/**
 * Safe key-value storage on top of localStorage.
 *
 * Every call is guarded: when localStorage is missing, disabled (privacy mode,
 * blocked cookies) or full, values live in memory for the rest of the visit
 * and the app keeps working.
 */
export interface KeyValueStorage {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
  keys(): string[];
}

/** Key prefix of everything the app stores. */
export const KEY_PREFIX = 'hrave-uceni:';

/** Key prefix of what is stored per grade (D2, D4): `hrave-uceni:grade-<id>:`. */
export const gradeKeyPrefix = (grade: string): string => `${KEY_PREFIX}grade-${grade}:`;

export function createStorage(backend: () => Storage | null | undefined): KeyValueStorage {
  const memory = new Map<string, string>();
  /** Keys removed while the backend failed, so a stale backend value is not read back. */
  const removed = new Set<string>();

  function attempt<T>(fn: (s: Storage) => T): { ok: true; value: T } | { ok: false } {
    try {
      const storage = backend();
      if (!storage) return { ok: false };
      return { ok: true, value: fn(storage) };
    } catch {
      return { ok: false };
    }
  }

  return {
    get(key) {
      if (memory.has(key)) return memory.get(key) ?? null;
      if (removed.has(key)) return null;
      const result = attempt((s) => s.getItem(key));
      return result.ok ? result.value : null;
    },
    set(key, value) {
      removed.delete(key);
      if (attempt((s) => s.setItem(key, value)).ok) memory.delete(key);
      else memory.set(key, value);
    },
    remove(key) {
      memory.delete(key);
      if (!attempt((s) => s.removeItem(key)).ok) removed.add(key);
    },
    keys() {
      const result = attempt((s) => Array.from({ length: s.length }, (_, i) => s.key(i)));
      const stored = result.ok ? result.value.filter((k): k is string => k !== null) : [];
      return [...new Set([...stored.filter((k) => !removed.has(k)), ...memory.keys()])];
    },
  };
}

/** The app's storage. `localStorage` is read lazily, inside the guard. */
export const appStorage: KeyValueStorage = createStorage(() => globalThis.localStorage);
