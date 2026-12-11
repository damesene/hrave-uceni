import { describe, expect, it, vi } from 'vitest';
import { migrate, VERSION_KEY, type Migration } from './migrations.js';
import { createStorage } from './storage.js';

function memory(entries: Record<string, string> = {}) {
  const storage = createStorage(() => undefined);
  for (const [k, v] of Object.entries(entries)) storage.set(k, v);
  return storage;
}

function step(to: number, log: number[], fail = false): Migration {
  return {
    to,
    run: () => {
      log.push(to);
      if (fail) throw new Error(`step ${to} broke`);
    },
  };
}

describe('migrate', () => {
  it('writes version 1 when there are no steps', () => {
    const storage = memory();
    expect(migrate(storage, [])).toBe(1);
    expect(storage.get(VERSION_KEY)).toBe('1');
  });

  it('runs pending steps in order, once', () => {
    const storage = memory();
    const log: number[] = [];
    const steps = [step(3, log), step(2, log)];
    expect(migrate(storage, steps)).toBe(3);
    expect(log).toEqual([2, 3]);
    migrate(storage, steps);
    expect(log).toEqual([2, 3]);
  });

  it('starts after the stored version', () => {
    const storage = memory({ [VERSION_KEY]: '2' });
    const log: number[] = [];
    migrate(storage, [step(2, log), step(3, log)]);
    expect(log).toEqual([3]);
  });

  it('treats a missing or corrupt version as 1', () => {
    for (const raw of [undefined, 'abc', '0', '-2', '1.5', '']) {
      const storage = memory(raw === undefined ? {} : { [VERSION_KEY]: raw });
      const log: number[] = [];
      migrate(storage, [step(2, log)]);
      expect(log, `version ${raw}`).toEqual([2]);
    }
  });

  it('never goes back from a newer stored version', () => {
    const storage = memory({ [VERSION_KEY]: '9' });
    expect(migrate(storage, [step(2, [])])).toBe(9);
    expect(storage.get(VERSION_KEY)).toBe('9');
  });

  it('goes on after a failing step and still writes the version', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const storage = memory();
    const log: number[] = [];
    expect(migrate(storage, [step(2, log, true), step(3, log)])).toBe(3);
    expect(log).toEqual([2, 3]);
    expect(storage.get(VERSION_KEY)).toBe('3');
    expect(warn).toHaveBeenCalledOnce();
  });

  it('does not throw when storage is blocked', () => {
    const storage = createStorage(() => {
      throw new Error('denied');
    });
    expect(() => migrate(storage, [step(2, [])])).not.toThrow();
  });
});

describe('v2 → v3 (settings and selection per grade)', () => {
  const v2 = {
    'hrave-uceni:en:max-chain': '5',
    'hrave-uceni:math:train-min': '8',
    'hrave-uceni:custom-words': '["bag","dog"]',
    'hrave-uceni:theme': 'night',
    'hrave-uceni:primary-language': 'en',
    'other-app:en:max-chain': '9',
    'hrave-uceni:custom-words-x': 'a',
    'hrave-uceni:english': 'b',
  };

  it('moves settings and the selection to grade 1 and leaves the rest', () => {
    const storage = memory({ ...v2, [VERSION_KEY]: '2' });
    expect(migrate(storage)).toBe(3);
    expect(storage.get('hrave-uceni:grade-1:en:max-chain')).toBe('5');
    expect(storage.get('hrave-uceni:grade-1:math:train-min')).toBe('8');
    expect(storage.get('hrave-uceni:grade-1:custom-words')).toBe('["bag","dog"]');
    for (const old of [
      'hrave-uceni:en:max-chain',
      'hrave-uceni:math:train-min',
      'hrave-uceni:custom-words',
    ]) {
      expect(storage.get(old), old).toBeNull();
    }
    expect(storage.get('hrave-uceni:theme')).toBe('night');
    expect(storage.get('hrave-uceni:primary-language')).toBe('en');
    expect(storage.get('other-app:en:max-chain')).toBe('9');
    expect(storage.get('hrave-uceni:custom-words-x')).toBe('a');
    expect(storage.get('hrave-uceni:english')).toBe('b');
    expect(storage.keys().filter((k) => k.startsWith('hrave-uceni:grade-2'))).toEqual([]);
  });

  it('turns a v1 selection into grade-1 ids in one start', () => {
    const storage = memory({ 'hrave-uceni:custom-words': '[{"en":"pencil case","cz":"penál"}]' });
    expect(migrate(storage)).toBe(3);
    expect(storage.get('hrave-uceni:grade-1:custom-words')).toBe('["pencil-case"]');
    expect(storage.get('hrave-uceni:custom-words')).toBeNull();
  });

  it('keeps a value already moved by an earlier run', () => {
    const storage = memory({
      'hrave-uceni:en:max-chain': '5',
      'hrave-uceni:grade-1:en:max-chain': '6',
      [VERSION_KEY]: '2',
    });
    migrate(storage);
    expect(storage.get('hrave-uceni:grade-1:en:max-chain')).toBe('6');
    expect(storage.get('hrave-uceni:en:max-chain')).toBeNull();
  });

  it('does not run again on version 3', () => {
    const storage = memory({ 'hrave-uceni:en:max-chain': '5', [VERSION_KEY]: '3' });
    migrate(storage);
    expect(storage.get('hrave-uceni:en:max-chain')).toBe('5');
  });
});

describe('v2 → v3 on an almost full localStorage', () => {
  /** A Storage holding at most `budget` characters of keys and values. */
  function limited(budget: number, entries: Record<string, string>): Storage {
    const map = new Map(Object.entries(entries));
    const used = () => [...map].reduce((n, [k, v]) => n + k.length + v.length, 0);
    return {
      get length() {
        return map.size;
      },
      clear: () => map.clear(),
      getItem: (k) => map.get(k) ?? null,
      key: (i) => [...map.keys()][i] ?? null,
      removeItem: (k) => void map.delete(k),
      setItem: (k, v) => {
        const before = map.get(k);
        map.set(k, String(v));
        if (used() > budget) {
          if (before === undefined) map.delete(k);
          else map.set(k, before);
          throw new DOMException('full', 'QuotaExceededError');
        }
      },
    };
  }

  it('frees the old key before writing the moved one', () => {
    const old = { 'hrave-uceni:en:max-chain': '5', [VERSION_KEY]: '2' };
    const size = Object.entries(old).reduce((n, [k, v]) => n + k.length + v.length, 0);
    // Room for the longer key ('grade-1:' is 8 characters), not for both copies.
    const backend = limited(size + 8, old);
    migrate(createStorage(() => backend));
    expect(backend.getItem('hrave-uceni:grade-1:en:max-chain')).toBe('5');
    expect(backend.getItem('hrave-uceni:en:max-chain')).toBeNull();
  });
});
