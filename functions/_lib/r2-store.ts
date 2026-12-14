/**
 * The store on Cloudflare R2 (`env.DATA`): versions are R2 etags, the
 * conditions R2's `onlyIf`. The only file of the API that knows R2; the core
 * (`server/core/`) sees a `Store`.
 */
import type { Store, WriteCondition } from '../../server/core/store.js';

/**
 * The part of R2's binding used (`R2Bucket` has it), written out so this
 * adapter also compiles where the Workers types are not loaded (the contract
 * tests run it on Miniflare's R2).
 */
export interface R2Like {
  get(key: string): Promise<{
    etag: string;
    size: number;
    body: ReadableStream<Uint8Array>;
    text(): Promise<string>;
  } | null>;
  put(
    key: string,
    value: string,
    options: {
      onlyIf?: { etagMatches?: string; etagDoesNotMatch?: string };
      httpMetadata?: { contentType?: string };
    },
  ): Promise<{ etag: string } | null>;
  delete(key: string): Promise<void>;
  list(options: {
    prefix?: string;
    cursor?: string;
  }): Promise<{ objects: { key: string }[]; truncated: boolean; cursor?: string }>;
}

const contentType = (key: string) =>
  key.endsWith('.md') ? 'text/markdown; charset=utf-8' : 'application/json; charset=utf-8';

function onlyIf(condition?: WriteCondition) {
  if (!condition) return undefined;
  return 'ifAbsent' in condition ? { etagDoesNotMatch: '*' } : { etagMatches: condition.ifVersion };
}

export function r2Store(bucket: R2Like): Store {
  return {
    async read(key) {
      const object = await bucket.get(key);
      return object ? { text: await object.text(), version: object.etag } : null;
    },
    async write(key, text, condition) {
      const written = await bucket.put(key, text, {
        onlyIf: onlyIf(condition),
        httpMetadata: { contentType: contentType(key) },
      });
      return written?.etag ?? null;
    },
    async delete(key) {
      await bucket.delete(key);
    },
    // The body as R2 gives it: piped on by the runtime, never read here.
    async readStream(key) {
      const object = await bucket.get(key);
      return object ? { size: object.size, body: object.body } : null;
    },
    async list(prefix) {
      const keys: string[] = [];
      let cursor: string | undefined;
      do {
        const page = await bucket.list({ prefix, cursor });
        keys.push(...page.objects.map((o) => o.key));
        cursor = page.truncated ? page.cursor : undefined;
      } while (cursor);
      return keys.sort();
    },
  };
}
