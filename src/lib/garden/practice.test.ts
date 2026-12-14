import { describe, expect, it } from 'vitest';
import { itemSubject } from '../progress/practice.js';
import {
  chooseMixedWatering,
  chooseWatering,
  wateringSubjects,
  gardenRound,
  trivialFact,
  WATERING_SIZE,
  weedItems,
  weedVariant,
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

describe('weed questions (owner, 2026-12-14: what the child needs to practise)', () => {
  const weed = (col: number, row: number, at = 4) => ({ area: 'flowerbed', col, row, at });
  const SUBJECTS = ['english', 'math', 'world'] as const;

  it('hard and due items first, then learning, then known; one weed, the same question each time', () => {
    const items = {
      'math:2+3': item(4, recent),
      'math:4+3': item(3),
      'math:6+2': item(1),
      'math:7+1': item(4, old),
    };
    const ask = () => weedItems([weed(0, 0)], { items }, ['math'], NOW, undefined)[0];
    // The weak tier ("nejde mi" and the known item due again) is all a weed chooses from.
    expect(['math:6+2', 'math:7+1']).toContain(ask());
    expect(ask()).toBe(ask());
    // Nothing weak: learning before known.
    const calm = { 'math:2+3': item(4, recent), 'math:4+3': item(3) };
    expect(weedItems([weed(0, 0)], { items: calm }, ['math'], NOW)).toEqual(['math:4+3']);
  });

  it('no trivial facts (n + 0, n − 0, n − n) while anything else can be asked', () => {
    const items = {
      'math:5-0': item(1),
      'math:4+0': item(1),
      'math:0+3': item(1),
      'math:6-6': item(1),
      'math:5+4': item(4, recent),
    };
    for (let col = 0; col < 3; col++)
      expect(weedItems([weed(col, 1, col * 4)], { items }, ['math'], NOW)).toEqual(['math:5+4']);
    expect(trivialFact('math:5-0')).toBe(true);
    expect(trivialFact('math:6-6')).toBe(true);
    expect(trivialFact('math:0+3')).toBe(true);
    expect(trivialFact('math:5-4')).toBe(false);
    expect(trivialFact('en:cat:cs-en')).toBe(false);
    // Only trivial ones left: they are asked rather than nothing.
    const only = { 'math:5-0': item(1) };
    expect(weedItems([weed(0, 0)], { items: only }, ['math'], NOW)).toEqual(['math:5-0']);
  });

  it('weeds up together ask different subjects and never the same item', () => {
    const items = {
      'math:6+2': item(1),
      'math:7+5': item(1),
      'math:9-4': item(1),
      'en:cat:cs-en': item(1),
      'en:dog:en-cs': item(2),
      'clock:analog:to-words:half': item(1),
    };
    const asked = weedItems(
      [weed(0, 0, 4), weed(1, 0, 8), weed(0, 1, 12)],
      { items },
      SUBJECTS,
      NOW,
    );
    expect(asked.every((k) => k !== null)).toBe(true);
    expect(new Set(asked).size).toBe(3);
    expect(new Set(asked.map((k) => itemSubject(k!)))).toEqual(
      new Set(['math', 'english', 'world']),
    );
    // One subject only: still no item twice, and null once nothing is left.
    const math = { 'math:6+2': item(1), 'math:7+5': item(1) };
    const two = weedItems(
      [weed(0, 0), weed(1, 0, 8), weed(0, 1, 12)],
      { items: math },
      SUBJECTS,
      NOW,
    );
    expect(two.filter(Boolean).sort()).toEqual(['math:6+2', 'math:7+5']);
    expect(two.filter((k) => k === null)).toHaveLength(1);
  });

  it('never the item played last again while another can be asked', () => {
    const items = { 'math:6+2': item(1, old), 'math:7+5': item(1, recent) };
    for (let col = 0; col < 3; col++)
      expect(weedItems([weed(col, 0, 4 * col)], { items }, ['math'], NOW)).toEqual(['math:6+2']);
  });

  it('each weed chooses by its own seed; a later weed never changes an earlier one', () => {
    const items = Object.fromEntries(
      [
        [6, 2],
        [7, 5],
        [9, 4],
        [8, 3],
        [5, 6],
        [3, 4],
      ].map(([a, b]) => [`math:${a}+${b}`, item(1, old)]),
    );
    const firsts = new Set(
      Array.from(
        { length: 12 },
        (_, i) => weedItems([weed(i % 3, i % 2, 4 * i)], { items }, ['math'], NOW)[0],
      ),
    );
    expect(firsts.size).toBeGreaterThan(1);
    const one = weedItems([weed(0, 0, 4)], { items }, ['math'], NOW);
    const both = weedItems([weed(0, 0, 4), weed(1, 0, 8)], { items }, ['math'], NOW);
    expect(both[0]).toBe(one[0]);
    expect(both[1]).not.toBe(both[0]);
  });

  it('only playable items, as played', () => {
    const items = { 'math:6+2': item(1), 'en:cat:say': item(1) };
    expect(weedItems([weed(0, 0)], { items }, SUBJECTS, NOW, (k) => k.startsWith('en:'))).toEqual([
      'en:cat:cs-en',
    ]);
  });
});

describe('garden variants', () => {
  it("a weed's question names its cell, read back strictly", () => {
    const v = weedVariant({ area: 'meadow', col: 2, row: 1 });
    expect(v).toBe('garden-weed-meadow-2-1');
    expect(gardenRound(v)).toEqual({ kind: 'weed', weed: { area: 'meadow', col: 2, row: 1 } });
    expect(gardenRound('garden')).toEqual({ kind: 'water' });
    for (const bad of [
      'garden-weed-0',
      'garden-weed-',
      'garden-weed-meadow-12-1',
      'unit1',
      undefined,
    ])
      expect(gardenRound(bad)).toBeUndefined();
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
