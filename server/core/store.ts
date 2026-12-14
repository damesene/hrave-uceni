/**
 * Where the API keeps its files, in our own terms (not any provider's): a
 * `Store` holds text under keys (`users/anicka/user.json`) and writes on a
 * condition, so two devices never write over each other. Adapters map it to
 * a backend: `r2Store` (Cloudflare R2, `functions/_lib/r2-store.ts`),
 * `fsStore` (a folder, `server/fs-store.ts`), `MemoryStore` (tests,
 * benches), `wranglerStore` (the owner's scripts, `scripts/r2.ts`).
 *
 * On top of it, the JSON files as the API uses them: read whole on every
 * request (no cache a hand edit could miss), parsed, written pretty-printed
 * (`formatFile`) with a conditional write, retried when another writer came
 * first.
 *
 * The core (`server/core/`) never imports a provider: it runs unchanged in
 * Workers, in Node and in tests.
 */
import { formatFile } from '../../src/lib/progress/files.js';

/** A stored text's version, opaque: an R2 etag, a content hash, a counter. */
export type Version = string;

export interface Stored {
  text: string;
  version: Version;
}

/** Write only if the key still has this version, or only if it has none yet. */
export type WriteCondition = { ifVersion: Version } | { ifAbsent: true };

export interface Store {
  /** The text at `key` and its version; null when there is none. */
  read(key: string): Promise<Stored | null>;
  /**
   * Writes `text` at `key` (unconditionally without `condition`); the new
   * version, or null when the condition failed (another writer came first).
   */
  write(key: string, text: string, condition?: WriteCondition): Promise<Version | null>;
  /** Removes `key`; nothing happens when it is not there. */
  delete(key: string): Promise<void>;
  /**
   * The keys under `prefix`, sorted. Optional: only a store that lists
   * cheaply has it (a folder, R2 through its binding); code without it reads
   * `history/index.json` instead.
   */
  list?(prefix: string): Promise<string[]>;
  /**
   * The bytes at `key` as a stream, with their count; null when there is
   * none. Optional: a store that has the bytes at hand (R2's body) passes
   * them on without a string or a copy (the parent view's month); without
   * it, `readBytes` encodes `read`'s text.
   */
  readStream?(key: string): Promise<StoredBytes | null>;
}

export interface StoredBytes {
  size: number;
  body: ReadableStream<Uint8Array>;
}

/** The bytes at `key` (the store's stream when it has one), null when there are none. */
export async function readBytes(store: Store, key: string): Promise<StoredBytes | null> {
  if (store.readStream) return store.readStream(key);
  const stored = await store.read(key);
  if (!stored) return null;
  const bytes = new TextEncoder().encode(stored.text);
  return { size: bytes.byteLength, body: new Blob([bytes]).stream() };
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
  version: Version;
}

/** The file at `key` parsed, null when there is none; InvalidFile when it does not parse. */
export async function readFile<T>(
  store: Store,
  key: string,
  parse: (value: unknown) => T | null,
): Promise<Loaded<T> | null> {
  const stored = await store.read(key);
  if (!stored) return null;
  let value: T | null;
  try {
    value = parse(JSON.parse(stored.text));
  } catch {
    value = null;
  }
  if (value === null) throw new InvalidFile(key);
  return { value, version: stored.version };
}

/**
 * Reads the file (or `empty()`), applies `change` and writes the result only
 * if nobody wrote in between (its version, or "not there yet"); tries again
 * from a fresh read otherwise. A change that returns the same value writes
 * nothing.
 */
export async function updateFile<T>(
  store: Store,
  key: string,
  parse: (value: unknown) => T | null,
  empty: () => T,
  change: (current: T) => T,
): Promise<{ value: T }> {
  for (let attempt = 0; attempt < WRITE_TRIES; attempt++) {
    const loaded = await readFile(store, key, parse);
    const current = loaded ? loaded.value : empty();
    const next = change(current);
    if (loaded && next === current) return { value: current };
    const written = await writeFile(store, key, next, loaded?.version ?? null);
    if (written) return { value: next };
  }
  throw new WriteConflict(key);
}

/**
 * Writes `value` only if the file still has `version` (null: only if it is
 * not there); the new version, or null when another writer came first.
 */
export function writeFile(
  store: Store,
  key: string,
  value: unknown,
  version: Version | null,
): Promise<Version | null> {
  const condition: WriteCondition = version === null ? { ifAbsent: true } : { ifVersion: version };
  return store.write(key, formatFile(value), condition);
}
