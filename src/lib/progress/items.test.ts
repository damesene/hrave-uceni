import { describe, expect, it } from 'vitest';
import {
  clockItem,
  clockTimeKind,
  englishDirection,
  englishItem,
  isItemKey,
  keyPart,
  mathItem,
} from './items.js';

describe('item keys (A9)', () => {
  it('builds the keys of the plan', () => {
    expect(englishItem('jacket', 'cs-en')).toBe('en:jacket:cs-en');
    expect(englishItem('pencil-case', englishDirection('en'))).toBe('en:pencil-case:en-cs');
    expect(mathItem(7, '+', 8)).toBe('math:7+8');
    expect(mathItem(15, '-', 9)).toBe('math:15-9');
    expect(clockItem('analog', 'to-words', 45)).toBe('clock:analog:to-words:quarter');
  });

  it('names the kind of a clock time', () => {
    expect([0, 30, 15, 45, 5, 50].map(clockTimeKind)).toEqual([
      'hour',
      'half',
      'quarter',
      'quarter',
      'five',
      'five',
    ]);
  });

  it('accepts every built key and nothing else', () => {
    for (const key of [
      englishItem('cold-adj', 'say'),
      mathItem(100, '-', 37),
      clockItem('digital', 'to-clock', 0),
    ])
      expect(isItemKey(key)).toBe(true);
    for (const bad of [
      'en:Jacket:cs-en',
      'en:jacket:cs',
      'en:jacket',
      'math:7*8',
      'math:7+',
      'math:12345+1',
      'clock:analog:to-words:minute',
      'quiz:jacket',
      ' en:jacket:cs-en',
      `en:${'a'.repeat(80)}:cs-en`,
      7,
      null,
    ])
      expect(isItemKey(bad)).toBe(false);
  });
});

describe('keyPart', () => {
  it('is split(":")[n], for any text', () => {
    const keys = [
      'en:jacket:cs-en',
      'math:7+8',
      'clock:analog:to-words:quarter',
      'en',
      '',
      ':',
      'a::b:',
    ];
    for (const key of keys)
      for (let n = 0; n < 5; n++) expect(keyPart(key, n)).toBe(key.split(':')[n]);
  });
});
