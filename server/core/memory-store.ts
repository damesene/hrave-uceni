import type { Store, Version, WriteCondition } from './store.js';

/**
 * A store in memory, with the conditional writes of every store: the unit
 * tests and the benches run the real API on it. Not for keeping data.
 */
export class MemoryStore implements Store {
  readonly files = new Map<string, { text: string; version: Version }>();
  #next = 0;
  /** Runs before each write: a test writes here to play another device. */
  beforeWrite: ((key: string) => void) | null = null;
  /** Writes tried, and reads (found or not): a request's store operations. */
  writes = 0;
  reads = 0;

  async read(key: string) {
    this.reads++;
    const file = this.files.get(key);
    return file ? { text: file.text, version: file.version } : null;
  }

  async write(key: string, text: string, condition?: WriteCondition) {
    this.beforeWrite?.(key);
    this.writes++;
    const current = this.files.get(key);
    if (condition && 'ifVersion' in condition && current?.version !== condition.ifVersion)
      return null;
    if (condition && 'ifAbsent' in condition && current) return null;
    const version = `v${++this.#next}`;
    this.files.set(key, { text, version });
    return version;
  }

  async delete(key: string) {
    this.files.delete(key);
  }

  async list(prefix: string) {
    return [...this.files.keys()].filter((k) => k.startsWith(prefix)).sort();
  }

  /** Writes a file as a hand edit would (no condition, not counted). */
  set(key: string, value: unknown) {
    this.files.set(key, {
      text: typeof value === 'string' ? value : JSON.stringify(value),
      version: `v${++this.#next}`,
    });
  }

  json(key: string): unknown {
    const file = this.files.get(key);
    return file ? JSON.parse(file.text) : undefined;
  }
}
