import { describe, expect, it } from 'vitest';
import { createStorage } from './storage.js';

/** A Storage whose every method throws, like a browser with storage blocked. */
function blocked(): Storage {
  const fail = () => {
    throw new DOMException('denied', 'SecurityError');
  };
  return {
    get length(): number {
      return fail();
    },
    clear: fail,
    getItem: fail,
    key: fail,
    removeItem: fail,
    setItem: fail,
  };
}

/** A working in-memory Storage, optionally full. */
function memoryStorage(full = false): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (k) => map.get(k) ?? null,
    key: (i) => [...map.keys()][i] ?? null,
    removeItem: (k) => void map.delete(k),
    setItem: (k, v) => {
      if (full) throw new DOMException('full', 'QuotaExceededError');
      map.set(k, String(v));
    },
  };
}

describe('createStorage', () => {
  it('reads and writes through a working storage', () => {
    const backend = memoryStorage();
    const storage = createStorage(() => backend);
    storage.set('a', '1');
    expect(backend.getItem('a')).toBe('1');
    expect(storage.get('a')).toBe('1');
    storage.remove('a');
    expect(storage.get('a')).toBeNull();
  });

  it('keeps working in memory when storage is blocked', () => {
    const storage = createStorage(blocked);
    expect(storage.get('a')).toBeNull();
    storage.set('a', '1');
    expect(storage.get('a')).toBe('1');
    expect(storage.keys()).toEqual(['a']);
    storage.remove('a');
    expect(storage.get('a')).toBeNull();
  });

  it('keeps working when even reaching localStorage throws', () => {
    const storage = createStorage(() => {
      throw new DOMException('denied', 'SecurityError');
    });
    storage.set('a', '1');
    expect(storage.get('a')).toBe('1');
  });

  it('works without any storage', () => {
    const storage = createStorage(() => undefined);
    storage.set('a', '1');
    expect(storage.get('a')).toBe('1');
  });

  it('keeps a value in memory when the storage is full, and prefers it over the stored one', () => {
    const backend = memoryStorage();
    backend.setItem('a', 'old');
    let full = false;
    const storage = createStorage(() =>
      full ? { ...backend, setItem: memoryStorage(true).setItem } : backend,
    );
    full = true;
    storage.set('a', 'new');
    expect(storage.get('a')).toBe('new');
    expect(backend.getItem('a')).toBe('old');
  });

  it('does not read back a value it failed to remove', () => {
    const backend = memoryStorage();
    backend.setItem('a', 'stored');
    let failing = false;
    const storage = createStorage(() => (failing ? blocked() : backend));
    failing = true;
    storage.remove('a');
    failing = false;
    expect(storage.get('a')).toBeNull();
    expect(storage.keys()).toEqual([]);
  });

  it('lists stored and in-memory keys once each', () => {
    const backend = memoryStorage();
    backend.setItem('a', '1');
    const storage = createStorage(() => backend);
    storage.set('b', '2');
    expect(storage.keys().sort()).toEqual(['a', 'b']);
  });
});
