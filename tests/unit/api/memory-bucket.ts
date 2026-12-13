import type { Bucket, PutOptions } from '../../../functions/_lib/bucket.js';

/** R2 in memory, with the conditional writes the API uses. */
export class MemoryBucket implements Bucket {
  readonly files = new Map<string, { text: string; etag: string }>();
  #next = 0;
  /** Runs before each put: a test writes here to play another device. */
  beforePut: ((key: string) => void) | null = null;
  puts = 0;

  async get(key: string) {
    const file = this.files.get(key);
    if (!file) return null;
    return { etag: file.etag, text: async () => file.text };
  }

  async put(key: string, value: string, options: PutOptions = {}) {
    this.beforePut?.(key);
    this.puts++;
    const current = this.files.get(key);
    const { etagMatches, etagDoesNotMatch } = options.onlyIf ?? {};
    if (etagMatches !== undefined && current?.etag !== etagMatches) return null;
    if (etagDoesNotMatch === '*' && current) return null;
    const etag = `etag-${++this.#next}`;
    this.files.set(key, { text: value, etag });
    return { etag };
  }

  /** Writes a file as a hand edit would (no condition). */
  set(key: string, value: unknown) {
    this.files.set(key, {
      text: typeof value === 'string' ? value : JSON.stringify(value),
      etag: `etag-${++this.#next}`,
    });
  }

  json(key: string): unknown {
    const file = this.files.get(key);
    return file ? JSON.parse(file.text) : undefined;
  }
}
