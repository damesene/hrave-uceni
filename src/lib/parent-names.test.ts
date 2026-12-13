import { describe, expect, it } from 'vitest';
import { gameSubject, parentNames } from './parent-names.js';

const UNIT = { id: 'unit3', name: 'Unit 3', icon: '🏠', words: [] };

describe('parent names: a game in the history', () => {
  const names = parentNames([UNIT], '1');

  it('starts with its subject, from the registry', () => {
    expect(names.game('english:quiz', 'unit3', '1')).toBe('Angličtina · Kvíz · Unit 3');
    expect(names.game('math:problems', undefined, '1')).toBe('Matematika · Příklady');
    expect(names.game('world:clock', undefined, '1')).toBe('Prvouka · Kolik je hodin?');
    expect(gameSubject('world:clock')?.icon).toBe('subject-world');
  });

  it('ends in its grade when played in another one; leaves the subject out on request', () => {
    expect(names.game('math:problems', undefined, '2')).toBe('Matematika · Příklady · 2. třída');
    expect(names.game('english:quiz', 'unit3', '1', false)).toBe('Kvíz · Unit 3');
  });
});
