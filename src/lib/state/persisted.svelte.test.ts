// @vitest-environment jsdom
import { flushSync } from 'svelte';
import { describe, expect, it } from 'vitest';
import { integerIn, oneOf, persisted } from './persisted.svelte.js';
import { createStorage } from './storage.js';

const memory = () => createStorage(() => undefined);

describe('persisted', () => {
  it('reads lazily, on first access', () => {
    const storage = memory();
    const value = persisted('k', { parse: oneOf('a', 'b'), default: 'a', storage });
    storage.set('k', 'b');
    expect(value.value).toBe('b');
  });

  it('falls back to the default for missing, invalid or unparsable values', () => {
    const storage = memory();
    storage.set('bad', 'zzz');
    storage.set('json', '{');
    expect(persisted('none', { parse: oneOf('a'), default: 'a', storage }).value).toBe('a');
    expect(persisted('bad', { parse: oneOf('a', 'b'), default: 'a', storage }).value).toBe('a');
    const parseJson = (raw: string) => JSON.parse(raw) as string[];
    expect(persisted('json', { parse: parseJson, default: [], storage }).value).toEqual([]);
  });

  it('writes on assignment and serializes objects as JSON', () => {
    const storage = memory();
    const list = persisted<string[]>('list', {
      parse: (raw) => JSON.parse(raw),
      default: [],
      storage,
    });
    list.value = ['x'];
    expect(storage.get('list')).toBe('["x"]');
    const count = persisted('n', { parse: integerIn(1, 9), default: 3, storage });
    count.value = 5;
    expect(storage.get('n')).toBe('5');
  });

  it('reset removes the stored value', () => {
    const storage = memory();
    const value = persisted('k', { parse: oneOf('a', 'b'), default: 'a', storage });
    value.value = 'b';
    value.reset();
    expect(value.value).toBe('a');
    expect(storage.get('k')).toBeNull();
  });

  it('is reactive', () => {
    const value = persisted('k', { parse: oneOf('a', 'b'), default: 'a', storage: memory() });
    const seen: string[] = [];
    const cleanup = $effect.root(() => {
      $effect(() => {
        seen.push(value.value);
      });
    });
    flushSync();
    value.value = 'b';
    flushSync();
    cleanup();
    expect(seen).toEqual(['a', 'b']);
  });
});

describe('persisted inside effects', () => {
  it('can be assigned inside an $effect without looping', () => {
    const value = persisted('k', { parse: oneOf('a', 'b'), default: 'a', storage: memory() });
    let runs = 0;
    const cleanup = $effect.root(() => {
      $effect(() => {
        runs++;
        value.value = 'b';
        value.reset();
      });
    });
    flushSync();
    cleanup();
    expect(runs).toBe(1);
  });

  it('does not notify readers when the same value is assigned', () => {
    const value = persisted('k', { parse: oneOf('a', 'b'), default: 'a', storage: memory() });
    let runs = 0;
    const cleanup = $effect.root(() => {
      $effect(() => {
        void value.value;
        runs++;
      });
    });
    flushSync();
    value.value = 'a';
    flushSync();
    cleanup();
    expect(runs).toBe(1);
  });

  it('still stores a choice equal to the default', () => {
    const storage = memory();
    const value = persisted('k', { parse: oneOf('a', 'b'), default: 'a', storage });
    value.value = 'a';
    expect(storage.get('k')).toBe('a');
  });
});

describe('parsers', () => {
  it('integerIn accepts integers and clamps them', () => {
    const parse = integerIn(2, 6);
    expect(parse('4')).toBe(4);
    expect(parse('99')).toBe(6);
    expect(parse('0')).toBe(2);
    expect(parse('4.5')).toBeUndefined();
    expect(parse('abc')).toBeUndefined();
    expect(parse('')).toBeUndefined();
  });

  it('oneOf accepts only its values', () => {
    expect(oneOf('cs', 'en')('en')).toBe('en');
    expect(oneOf('cs', 'en')('de')).toBeUndefined();
  });
});
