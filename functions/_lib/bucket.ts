/**
 * R2 as the API uses it: whole JSON files, read on every request, written
 * pretty-printed with a conditional write (etag) and retried when another
 * device wrote first. `Bucket` is the part of `R2Bucket` used, so tests pass
 * an in-memory store.
 */
import { formatFile } from '../../src/lib/progress/files.js';

export interface StoredObject {
  etag: string;
  text(): Promise<string>;
}

export interface PutOptions {
  onlyIf?: { etagMatches?: string; etagDoesNotMatch?: string };
  httpMetadata?: { contentType?: string };
}

export interface Bucket {
  get(key: string): Promise<StoredObject | null>;
  /** Null when the condition in `onlyIf` failed. */
  put(key: string, value: string, options?: PutOptions): Promise<{ etag: string } | null>;
}

/** A file that is there but not what the API writes: affects only its user, and is logged. */
export class InvalidFile extends Error {
  constructor(readonly key: string) {
    super(`invalid file ${key}`);
  }
}

/** Another writer won every try. */
export class WriteConflict extends Error {
  constructor(readonly key: string) {
    super(`write conflict on ${key}`);
  }
}

export const WRITE_TRIES = 4;

export interface Loaded<T> {
  value: T;
  etag: string;
}

/** The file at `key` parsed, null when there is none; InvalidFile when it does not parse. */
export async function readFile<T>(
  bucket: Bucket,
  key: string,
  parse: (value: unknown) => T | null,
): Promise<Loaded<T> | null> {
  const object = await bucket.get(key);
  if (!object) return null;
  let value: T | null;
  try {
    value = parse(JSON.parse(await object.text()));
  } catch {
    value = null;
  }
  if (value === null) throw new InvalidFile(key);
  return { value, etag: object.etag };
}

const JSON_TYPE = { contentType: 'application/json; charset=utf-8' };

/**
 * Reads the file (or `empty()`), applies `change` and writes the result only
 * if nobody wrote in between (etag, or "not there yet"); tries again from a
 * fresh read otherwise. A change that returns the same value writes nothing.
 */
export async function updateFile<T>(
  bucket: Bucket,
  key: string,
  parse: (value: unknown) => T | null,
  empty: () => T,
  change: (current: T) => T,
): Promise<{ value: T }> {
  for (let attempt = 0; attempt < WRITE_TRIES; attempt++) {
    const loaded = await readFile(bucket, key, parse);
    const current = loaded ? loaded.value : empty();
    const next = change(current);
    if (loaded && next === current) return { value: current };
    const written = await writeFile(bucket, key, next, loaded?.etag ?? null);
    if (written) return { value: next };
  }
  throw new WriteConflict(key);
}

/**
 * Writes `value` only if the file still has `etag` (null: only if it is not
 * there); the new etag, or null when another writer came first.
 */
export async function writeFile(
  bucket: Bucket,
  key: string,
  value: unknown,
  etag: string | null,
): Promise<string | null> {
  const onlyIf = etag === null ? { etagDoesNotMatch: '*' } : { etagMatches: etag };
  const written = await bucket.put(key, formatFile(value), { onlyIf, httpMetadata: JSON_TYPE });
  return written?.etag ?? null;
}
