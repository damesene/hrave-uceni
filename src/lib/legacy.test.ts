import { describe, expect, it } from 'vitest';
import { legacyTarget } from './legacy.js';

describe('legacyTarget', () => {
  it('drops latest from custom selection URLs, keeping the query', () => {
    expect(legacyTarget('/english/custom/latest')).toBe('/english/custom');
    expect(legacyTarget('/english/custom/latest/')).toBe('/english/custom');
    expect(legacyTarget('/english/custom/latest/quiz')).toBe('/english/custom/quiz');
    expect(legacyTarget('/english/custom/latest/results', '?correct=3&total=3')).toBe(
      '/english/custom/results?correct=3&total=3',
    );
  });

  it('leaves current URLs alone', () => {
    for (const path of [
      '/',
      '/english',
      '/english/custom',
      '/english/custom/select',
      '/english/unit1/quiz',
      '/english/latest',
      '/math',
    ]) {
      expect(legacyTarget(path), path).toBeNull();
    }
  });
});
