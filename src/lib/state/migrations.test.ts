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
