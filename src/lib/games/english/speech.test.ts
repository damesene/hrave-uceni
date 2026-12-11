import { describe, expect, it } from 'vitest';
import type { Word } from '#lib/content/types.js';
import { ipaLookup, matchesSpoken, normalizeSpoken } from './speech.js';

const eye: Word = { id: 'eye', en: 'eye', cz: 'oko', emoji: '👁️', ipa: 'aɪ' };
const ice: Word = {
  id: 'ice-cream',
  en: 'ice cream',
  cz: 'zmrzlina',
  emoji: '🍦',
  ipa: 'aɪs kriːm',
};

describe('normalizeSpoken', () => {
  it('drops punctuation, case and extra spaces', () => {
    expect(normalizeSpoken('  Ice-Cream!  ')).toBe('icecream');
    expect(normalizeSpoken('ice   cream.')).toBe('ice cream');
  });
});

describe('matchesSpoken', () => {
  const lookup = ipaLookup([eye, ice], [{ en: 'I', cz: 'já', emoji: '🙋', ipa: 'aɪ' }]);

  it('accepts the word itself', () => {
    expect(matchesSpoken('Ice cream.', ice, lookup)).toBe(true);
  });

  it('accepts a homophone from the dictionary', () => {
    expect(matchesSpoken('I', eye, lookup)).toBe(true);
  });

  it('rejects other words and unknown text', () => {
    expect(matchesSpoken('ice cream', eye, lookup)).toBe(false);
    expect(matchesSpoken('banana', eye, lookup)).toBe(false);
  });

  it('lets the dictionary IPA win over a word with the same text', () => {
    const odd: Word = { ...eye, id: 'odd', en: 'I', ipa: 'x' };
    const map = ipaLookup([odd], [{ en: 'I', cz: 'já', emoji: '🙋', ipa: 'aɪ' }]);
    expect(map.get('i')).toBe('aɪ');
  });

  it('never matches a homophone for a word without IPA', () => {
    const bare: Word = { ...eye, ipa: '' };
    const map = ipaLookup([bare], [{ en: 'aye', cz: 'ano', emoji: '👍', ipa: '' }]);
    expect(matchesSpoken('aye', bare, map)).toBe(false);
    expect(matchesSpoken('eye', bare, map)).toBe(true);
  });
});
