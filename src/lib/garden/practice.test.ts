import { describe, expect, it } from 'vitest';
import { itemSubject } from '../progress/practice.js';
import {
  chooseMixedWatering,
  chooseWatering,
  wateringSubjects,
  WATERING_SIZE,
  weedCandidates,
} from './practice.js';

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
  it('known items due again first, then known ones least recently seen, then any other played one', () => {
    const items = {
      'math:1+1': item(4, recent),
      'math:2+2': item(4, old),
      'math:3+3': item(3, recent, 3),
      'math:4+4': item(2),
      'en:cat:say': item(4, '2026-12-08T10:00:00Z'),
      'math:5+5': item(1, old),
      'math:6+6': { l: 0, r: 0, w: 0 },
    };
    // Owner, 2026-12-14: a weed blocks a plant, so it always has a question.
    expect(weedCandidates({ items }, NOW)).toEqual([
      'math:2+2',
      'math:3+3',
      'en:cat:cs-en',
      'math:1+1',
      'math:5+5',
      'math:4+4',
    ]);
    expect(weedCandidates({ items }, NOW, (k) => k.startsWith('en:'))).toEqual(['en:cat:cs-en']);
  });
});

describe('the mixed watering round (one can for the grade)', () => {
  const MIXED = {
    // Math: 3 waiting; English: 2 waiting; the clock: nothing waiting, played.
    'math:1+1': item(1),
    'math:2+2': item(1),
    'math:3+3': item(1),
    'math:4+4': item(3),
    'en:cat:cs-en': item(1),
    'en:dog:cs-en': item(1),
    'en:bird:cs-en': item(3),
    'clock:analog:to-clock:half': item(3),
  };

  it('5 questions shared by how much waits, one subject after another, an easier one first', () => {
    const round = chooseMixedWatering(
      { items: MIXED },
      ['english', 'math', 'world'],
      NOW,
      seeded(),
    );
    expect(round).toHaveLength(WATERING_SIZE);
    const subjects = round.map((r) => r.subject);
    // Math waits most: 3 questions, English 2; the clock has nothing waiting.
    expect(subjects.filter((s) => s === 'math')).toHaveLength(3);
    expect(subjects.filter((s) => s === 'english')).toHaveLength(2);
    expect(subjects).not.toContain('world');
    expect(round[0].tier).not.toBe('weak');
    // Never the same subject three times in a row (interleaved).
    for (let i = 2; i < round.length; i++)
      expect(new Set(subjects.slice(i - 2, i + 1)).size).toBeGreaterThan(1);
    // Each question's item is of its subject, each once.
    for (const r of round) expect(itemSubject(r.key)).toBe(r.subject);
    expect(new Set(round.map((r) => r.key)).size).toBe(round.length);
  });

  it('with nothing waiting anywhere, the played items of every subject alike', () => {
    const items = {
      'math:4+4': item(3),
      'math:5+5': item(4),
      'en:dog:cs-en': item(3),
      'clock:analog:to-clock:half': item(3),
    };
    const round = chooseMixedWatering({ items }, ['english', 'math', 'world'], NOW, seeded());
    expect(round).toHaveLength(4);
    expect(new Set(round.map((r) => r.subject))).toEqual(new Set(['english', 'math', 'world']));
    expect(chooseMixedWatering({ items: {} }, ['english', 'math'], NOW, seeded())).toEqual([]);
  });

  it("only the subjects asked for (the grade's)", () => {
    const round = chooseMixedWatering({ items: MIXED }, ['math'], NOW, seeded());
    expect(round.every((r) => r.subject === 'math')).toBe(true);
  });
});
