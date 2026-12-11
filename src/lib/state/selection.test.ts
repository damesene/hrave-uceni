import { describe, expect, it } from 'vitest';
import type { Category } from '#lib/content/types.js';
import { selectionToIds } from './migrations.v2.js';
import { SELECTION_KEY, selectedWords, uniqueIds } from './selection.js';
import { createStorage } from './storage.js';

const bag = { id: 'bag', en: 'bag', cz: 'taška', emoji: '🎒', ipa: 'bæɡ' };
const pencilCase = {
  id: 'pencil-case',
  en: 'pencil case',
  cz: 'penál',
  emoji: '👝',
  ipa: 'ˈpensl keɪs',
};
const cat = { id: 'cat', en: 'cat', cz: 'kočka', emoji: '🐱', ipa: 'kæt' };
const categories: Category[] = [
  { id: 'unit1', name: 'Unit 1', icon: '🎒', words: [bag, pencilCase] },
  { id: 'unit6', name: 'Unit 6', icon: '🦁', words: [cat, bag] },
];

describe('selectedWords', () => {
  it('looks words up by id, in selection order', () => {
    expect(selectedWords(['cat', 'bag'], categories)).toEqual([cat, bag]);
  });

  it('gives a word from several categories once', () => {
    expect(selectedWords(['bag'], categories)).toEqual([bag]);
  });

  it('skips ids that no longer exist', () => {
    expect(selectedWords(['gone', 'cat'], categories)).toEqual([cat]);
  });
});

describe('uniqueIds', () => {
  it('keeps non-empty strings once each', () => {
    expect(uniqueIds(['a', 'b', 'a', '', 3, null])).toEqual(['a', 'b']);
  });

  it('rejects anything but a list', () => {
    expect(uniqueIds('a')).toBeUndefined();
    expect(uniqueIds({})).toBeUndefined();
  });
});

describe('migration v1 → v2 (selection as ids)', () => {
  function run(stored: string | null): string | null {
    const storage = createStorage(() => undefined);
    if (stored !== null) storage.set(SELECTION_KEY, stored);
    selectionToIds.run(storage);
    return storage.get(SELECTION_KEY);
  }

  it('leaves empty storage alone', () => {
    expect(run(null)).toBeNull();
  });

  it('turns whole words into ids by their English text, once each', () => {
    const v1 = [
      { en: 'bag', cz: 'taška', emoji: '🎒' },
      { en: 'pencil case', cz: 'penál', emoji: '👝' },
      { en: 'bag', cz: 'taška', emoji: '🎒' },
    ];
    expect(run(JSON.stringify(v1))).toBe('["bag","pencil-case"]');
  });

  it('keeps a list that is already ids (a rerun after a failed version write)', () => {
    expect(run('["bag","pencil-case"]')).toBe('["bag","pencil-case"]');
  });

  it('skips entries without English text', () => {
    expect(run(JSON.stringify([{ en: '' }, null, 7, { cz: 'x' }, { en: 'cat' }]))).toBe('["cat"]');
  });

  it('removes corrupt or non-list data', () => {
    expect(run('{not json')).toBeNull();
    expect(run('{"en":"bag"}')).toBeNull();
    expect(run('"bag"')).toBeNull();
  });

  it('keeps an empty list empty', () => {
    expect(run('[]')).toBe('[]');
  });
});
