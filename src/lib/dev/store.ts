/**
 * The dev account's `Store` (server/core/store.ts) over the browser's
 * storage: the API's files under `hrave-uceni-dev:store:<key>`, each with a
 * version counter, so the core's conditional writes work as on R2. A write
 * is one synchronous step, so its condition is atomic in the page.
 */
import type { Store, Version, WriteCondition } from '../../../server/core/store.js';
import type { KeyValueStorage } from '#lib/state/storage.js';
import { randomId } from '#lib/progress/batch.js';
import { DEV_PREFIX } from './marker.js';

export const STORE_PREFIX = `${DEV_PREFIX}store:`;

interface Entry {
  text: string;
  version: Version;
}

export function devStore(storage: KeyValueStorage): Store & { keys(): string[] } {
  const get = (key: string): Entry | null => {
    const raw = storage.get(STORE_PREFIX + key);
    if (raw === null) return null;
    try {
      const entry = JSON.parse(raw) as Entry;
      return typeof entry.text === 'string' && typeof entry.version === 'string' ? entry : null;
    } catch {
      return null;
    }
  };
  const keys = () =>
    storage
      .keys()
      .filter((k) => k.startsWith(STORE_PREFIX))
      .map((k) => k.slice(STORE_PREFIX.length))
      .sort();

  return {
    async read(key) {
      return get(key);
    },
    async write(key: string, text: string, condition?: WriteCondition) {
      const current = get(key);
      if (condition && 'ifVersion' in condition && current?.version !== condition.ifVersion)
        return null;
      if (condition && 'ifAbsent' in condition && current) return null;
      const version = randomId();
      storage.set(STORE_PREFIX + key, JSON.stringify({ text, version }));
      return version;
    },
    async delete(key) {
      storage.remove(STORE_PREFIX + key);
    },
    async list(prefix) {
      return keys().filter((k) => k.startsWith(prefix));
    },
    keys,
  };
}
