import { describe, expect, it } from 'vitest';
import { seededRandom } from '../motif-words.js';
import { applyToProgress } from './apply.js';
import { emptyProgress, type ItemProgress, type ProgressFile } from './files.js';
import {
  choosePractice,
  improvedItems,
  itemSubject,
  levelsOf,
  playedItem,
  practiceCounts,
  practiceTier,
  PRACTICE_SIZE,
} from './practice.js';

const NOW = '2026-12-13T10:00:00.000Z';
const now = Date.parse(NOW);
const recent = '2026-12-12T10:00:00.000Z';
/** Longer ago than twice the first review interval (7 days): a known item is due again. */
const old = '2026-11-01T10:00:00.000Z';

const item = (l: number, t = recent): ItemProgress => ({ l, r: 1, w: 1, t });
const withItems = (items: Record<string, ItemProgress>): ProgressFile => ({
  ...emptyProgress(NOW),
  items,
});

/** `n` math facts at `level`, from `7+<start>` on. */
function facts(n: number, l: number, start = 0, t = recent): Record<string, ItemProgress> {
  return Object.fromEntries(
    Array.from({ length: n }, (_, i) => [`math:${l * 10}+${start + i}`, item(l, t)]),
  );
}

const tiers = (round: { tier: string }[]) =>
  round.reduce<Record<string, number>>((n, r) => ({ ...n, [r.tier]: (n[r.tier] ?? 0) + 1 }), {});

describe('tiers', () => {
  it('1 is hard, 2 and 3 learning, 4 known, a known item due again is hard; 0 is none', () => {
    expect(practiceTier(item(0), now)).toBeNull();
    expect(practiceTier(item(1), now)).toBe('weak');
    expect(practiceTier(item(2), now)).toBe('learning');
    expect(practiceTier(item(3, old), now)).toBe('learning');
    expect(practiceTier(item(4), now)).toBe('known');
    expect(practiceTier(item(4, old), now)).toBe('weak');
    // Due from its review interval on: 7 days, or `i`.
    const week = '2026-12-05T10:00:00.000Z';
    expect(practiceTier(item(4, week), now)).toBe('weak');
    expect(practiceTier({ ...item(4, week), i: 14 }, now)).toBe('known');
  });

  it('names the subject of a key; say is played as cs-en', () => {
    expect(itemSubject('en:cat:cs-en')).toBe('english');
    expect(itemSubject('math:7+8')).toBe('math');
    expect(itemSubject('clock:analog:to-words:half')).toBe('world');
    expect(playedItem('en:cat:say')).toBe('en:cat:cs-en');
    expect(playedItem('en:cat:en-cs')).toBe('en:cat:en-cs');
    expect(playedItem('math:7+8')).toBe('math:7+8');
  });
});

describe('choosePractice (A13)', () => {
  const plenty = withItems({ ...facts(12, 1), ...facts(12, 2), ...facts(12, 4) });

  it('a full round is 6 hard, 3 learning and 1 known, all different', () => {
    const round = choosePractice(plenty, 'math', now, seededRandom('a'));
    expect(round).toHaveLength(PRACTICE_SIZE);
    expect(tiers(round)).toEqual({ weak: 6, learning: 3, known: 1 });
    expect(new Set(round.map((r) => r.key)).size).toBe(PRACTICE_SIZE);
  });

  it('starts with an easier item when there is one', () => {
    for (const seed of ['a', 'b', 'c', 'd', 'e'])
      expect(choosePractice(plenty, 'math', now, seededRandom(seed))[0].tier).not.toBe('weak');
  });

  it('the same seed gives the same round, in any order of the items', () => {
    const reversed = withItems(Object.fromEntries(Object.entries(plenty.items).reverse()));
    const a = choosePractice(plenty, 'math', now, seededRandom('x'));
    expect(choosePractice(reversed, 'math', now, seededRandom('x'))).toEqual(a);
    const other = ['y', 'z', 'w'].map((s) => choosePractice(plenty, 'math', now, seededRandom(s)));
    expect(other.some((r) => JSON.stringify(r) !== JSON.stringify(a))).toBe(true);
  });

  it('nothing hard: no round', () => {
    const fine = withItems({ ...facts(5, 2), ...facts(5, 4) });
    expect(choosePractice(fine, 'math', now, seededRandom('a'))).toEqual([]);
    expect(choosePractice(withItems({}), 'math', now, seededRandom('a'))).toEqual([]);
  });

  it('few hard ones: the rest from learning, then known', () => {
    const round = choosePractice(
      withItems({ ...facts(2, 1), ...facts(12, 2), ...facts(12, 4) }),
      'math',
      now,
      seededRandom('a'),
    );
    expect(tiers(round)).toEqual({ weak: 2, learning: 7, known: 1 });
  });

  it('few learning and known: more hard ones fill the round', () => {
    const round = choosePractice(
      withItems({ ...facts(12, 1), ...facts(1, 2), ...facts(0, 4) }),
      'math',
      now,
      seededRandom('a'),
    );
    expect(tiers(round)).toEqual({ weak: 9, learning: 1 });
  });

  it('fewer than 10 played: all of them, once', () => {
    const round = choosePractice(
      withItems({ ...facts(2, 1), ...facts(1, 4) }),
      'math',
      now,
      seededRandom('a'),
    );
    expect(round.map((r) => r.key).sort()).toEqual(['math:10+0', 'math:10+1', 'math:40+0']);
  });

  it('a known item due again counts as hard', () => {
    const round = choosePractice(
      withItems({ ...facts(1, 4, 0, old) }),
      'math',
      now,
      seededRandom('a'),
    );
    expect(round).toEqual([{ key: 'math:40+0', play: 'math:40+0', tier: 'weak' }]);
  });

  it('only the subject asked, only what can be played', () => {
    const mixed = withItems({
      ...facts(3, 1),
      'clock:analog:to-words:half': item(1),
      'clock:digital:to-clock:hour': item(1),
      'en:cat:cs-en': item(1),
    });
    expect(
      choosePractice(mixed, 'world', now, seededRandom('a'))
        .map((r) => r.key)
        .sort(),
    ).toEqual(['clock:analog:to-words:half', 'clock:digital:to-clock:hour']);
    const analogOnly = (k: string) => k.startsWith('clock:analog:');
    expect(
      choosePractice(mixed, 'world', now, seededRandom('a'), analogOnly).map((r) => r.key),
    ).toEqual(['clock:analog:to-words:half']);
  });

  it('English: one direction per word, the hardest; say played as cs-en', () => {
    const english = withItems({
      'en:cat:cs-en': item(3),
      'en:cat:en-cs': item(1),
      'en:dog:say': item(1),
      'en:dog:cs-en': item(4),
      'en:sun:en-cs': item(2),
    });
    const round = choosePractice(english, 'english', now, seededRandom('a'));
    expect(round.map((r) => [r.key, r.play, r.tier]).sort()).toEqual([
      ['en:cat:en-cs', 'en:cat:en-cs', 'weak'],
      ['en:dog:say', 'en:dog:cs-en', 'weak'],
      ['en:sun:en-cs', 'en:sun:en-cs', 'learning'],
    ]);
  });
});

describe('practiceCounts', () => {
  it('counts what waits per subject: hard and due again, English by word', () => {
    const progress = withItems({
      ...facts(3, 1),
      ...facts(2, 2),
      'math:9+9': item(4, old),
      'clock:analog:to-words:half': item(1),
      'en:cat:cs-en': item(1),
      'en:cat:en-cs': item(1),
      'en:dog:cs-en': item(4),
    });
    expect(practiceCounts(progress, now)).toEqual({ english: 1, math: 4, world: 1 });
    expect(practiceCounts(withItems({}), now)).toEqual({ english: 0, math: 0, world: 0 });
  });

  it('leaves out what cannot be played', () => {
    const progress = withItems({ 'en:cat:cs-en': item(1), 'en:gone:cs-en': item(1) });
    expect(practiceCounts(progress, now, (k) => !k.includes('gone')).english).toBe(1);
  });
});

describe('what got better', () => {
  it('lists the items whose level went up, not a known item answered right', () => {
    const before = withItems({ 'math:1+1': item(1), 'math:2+2': item(4), 'math:3+3': item(2) });
    const keys = ['math:1+1', 'math:2+2', 'math:3+3', 'math:5+5'];
    const levels = levelsOf(before, keys, now);
    expect(levels).toEqual({ 'math:1+1': 1, 'math:2+2': 4, 'math:3+3': 2, 'math:5+5': 0 });
    const answers = [
      { item: 'math:1+1', right: true },
      { item: 'math:2+2', right: true },
      { item: 'math:3+3', right: false },
      { item: 'math:5+5', right: true },
    ].map((a) => ({ ...a, at: NOW }));
    const after = applyToProgress(
      before,
      {
        version: 1,
        id: 'batch-01',
        games: [
          {
            id: 'game-0001',
            game: 'math:problems',
            grade: '2',
            variant: 'practice',
            started: NOW,
            finished: true,
            result: { correct: 3, total: 4, mode: 'score' },
            answers,
            practised: [],
          },
        ],
      },
      NOW,
    );
    expect(improvedItems(levels, after, now)).toEqual(['math:1+1', 'math:5+5']);
  });

  it('a known item due again and answered right is better', () => {
    const before = withItems({ 'math:1+1': item(4, old) });
    const levels = levelsOf(before, ['math:1+1'], now);
    expect(improvedItems(levels, withItems({ 'math:1+1': item(4, NOW) }), now)).toEqual([
      'math:1+1',
    ]);
  });
});
