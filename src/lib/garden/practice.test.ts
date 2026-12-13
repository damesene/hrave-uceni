import { describe, expect, it } from 'vitest';
import { chooseWatering, wateringSubjects, WATERING_SIZE, weedCandidates } from './practice.js';

const NOW = Date.parse('2026-12-13T12:00:00Z');
const recent = '2026-12-12T10:00:00Z';
const old = '2026-11-01T10:00:00Z';
const item = (l: number, t = recent, s?: 1 | 2 | 3) => ({ l, r: 1, w: 1, t, ...(s ? { s } : {}) });
const seeded = () => {
  let x = 7;
  return () => (x = (x * 9301 + 49297) % 233280) / 233280;
};

describe('watering round', () => {
  it('5 questions from the practice choice, weak first', () => {
    const items = {
      'math:1+1': item(1),
      'math:2+2': item(1),
      'math:3+3': item(2),
      'math:4+4': item(3),
      'math:5+5': item(4),
      'math:6+6': item(4),
      'math:7+7': item(2),
      'en:cat:cs-en': item(1),
    };
    const round = chooseWatering({ items }, 'math', NOW, seeded());
    expect(round).toHaveLength(WATERING_SIZE);
    expect(round.every((r) => r.key.startsWith('math:'))).toBe(true);
    expect(round.filter((r) => r.tier === 'weak')).toHaveLength(2);
  });

  it('with nothing hard, any played items of the subject still water', () => {
    const items = { 'math:5+5': item(4), 'math:6+6': item(2), 'math:0+0': { l: 0, r: 0, w: 0 } };
    const round = chooseWatering({ items }, 'math', NOW, seeded());
    expect(round.map((r) => r.key).sort()).toEqual(['math:5+5', 'math:6+6']);
    expect(chooseWatering({ items }, 'english', NOW, seeded())).toEqual([]);
  });

  it('English: one direction per word, `say` asked as cs-en', () => {
    const items = { 'en:cat:cs-en': item(2), 'en:cat:en-cs': item(1), 'en:dog:say': item(1) };
    const round = chooseWatering({ items }, 'english', NOW, seeded());
    expect(round.map((r) => r.play).sort()).toEqual(['en:cat:en-cs', 'en:dog:cs-en']);
  });

  it('subjects with something played', () => {
    const items = { 'math:1+1': item(2), 'clock:analog:to-words:half': { l: 0, r: 0, w: 0 } };
    expect(wateringSubjects({ items }, ['english', 'math', 'world'])).toEqual(['math']);
    expect(wateringSubjects({ items }, ['english', 'math', 'world'], () => false)).toEqual([]);
  });
});

describe('weed questions', () => {
  it('known items due again first, then known ones least recently seen; never unknown ones', () => {
    const items = {
      'math:1+1': item(4, recent),
      'math:2+2': item(4, old),
      'math:3+3': item(3, recent, 3),
      'math:4+4': item(2),
      'en:cat:say': item(4, '2026-12-01T10:00:00Z'),
      'math:5+5': item(1),
    };
    expect(weedCandidates({ items }, NOW)).toEqual([
      'math:2+2',
      'math:3+3',
      'en:cat:cs-en',
      'math:1+1',
    ]);
    expect(weedCandidates({ items }, NOW, (k) => k.startsWith('en:'))).toEqual(['en:cat:cs-en']);
  });
});
