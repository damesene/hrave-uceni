import { describe, expect, it } from 'vitest';
import { legacyTarget } from './legacy.js';

describe('legacyTarget', () => {
  it('puts old subject URLs under grade 1, keeping the rest and the query', () => {
    expect(legacyTarget('/english')).toBe('/1/english');
    expect(legacyTarget('/english/')).toBe('/1/english');
    expect(legacyTarget('/english/unit1/quiz')).toBe('/1/english/unit1/quiz');
    expect(legacyTarget('/english/unit1/results', '?correct=3&total=3')).toBe(
      '/1/english/unit1/results?correct=3&total=3',
    );
    expect(legacyTarget('/math/pyramids/mixed')).toBe('/1/math/pyramids/mixed');
    expect(legacyTarget('/math')).toBe('/1/math');
  });

  it('drops latest from custom selection URLs in the same hop (D5)', () => {
    expect(legacyTarget('/english/custom/latest')).toBe('/1/english/custom');
    expect(legacyTarget('/english/custom/latest/')).toBe('/1/english/custom');
    expect(legacyTarget('/english/custom/latest/quiz')).toBe('/1/english/custom/quiz');
    expect(legacyTarget('/english/custom/latest/results', '?correct=3&total=3')).toBe(
      '/1/english/custom/results?correct=3&total=3',
    );
    expect(legacyTarget('/english/custom/select')).toBe('/1/english/custom/select');
    // Before D5 the bare custom URL was the picker.
    expect(legacyTarget('/english/custom')).toBe('/1/english/custom/select');
    expect(legacyTarget('/english/custom/')).toBe('/1/english/custom/select');
    // English only: math never had a custom selection.
    expect(legacyTarget('/math/custom')).toBe('/1/math/custom');
    expect(legacyTarget('/english/custom/latestx')).toBe('/1/english/custom/latestx');
  });

  it('leaves current and unrelated URLs alone', () => {
    for (const path of [
      '/',
      '/1',
      '/1/english',
      '/2/math/pyramids/mixed',
      '/englishx',
      '/grades',
    ]) {
      expect(legacyTarget(path), path).toBeNull();
    }
  });
});
