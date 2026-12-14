import { describe, expect, it } from 'vitest';
import { SUBJECTS } from '../curriculum/games.js';
import { scoreSummary, resultSummary } from '../data/scoring.js';
import { applyToProgress } from './apply.js';
import type { BatchGame } from './batch.js';
import { emptyProgress, type ItemProgress, type ProgressFile } from './files.js';
import {
  bestStars,
  inGrade,
  lastSubject,
  mastery,
  PROGRESS_SUBJECTS,
  STARLESS_GAMES,
  subjectCounts,
  subjectStars,
  thisWeek,
  unitKnown,
  weekStart,
  wordLevel,
} from './summary.js';

const NOW = '2026-12-13T10:00:00.000Z';
const now = Date.parse(NOW);
const at = '2026-12-12T10:00:00.000Z';

const withItems = (items: Record<string, ItemProgress>): ProgressFile => ({
  ...emptyProgress(NOW),
  items,
});
const item = (l: number, t = at): ItemProgress => ({ l, r: 1, w: 0, t });

function played(game: Partial<BatchGame>): ProgressFile {
  const g: BatchGame = {
    id: 'game-0001',
    game: 'english:quiz',
    grade: '1',
    started: at,
    finished: true,
    answers: [],
    practised: [],
    ...game,
  };
  return applyToProgress(emptyProgress(NOW), { version: 1, id: 'batch-01', games: [g] }, NOW);
}

describe('one progress, seen from a grade', () => {
  it('a grade sees its own best results and games, and every item', () => {
    let p = played({
      grade: '1',
      variant: 'unit1',
      result: { correct: 10, total: 10, mode: 'score' },
    });
    p = applyToProgress(
      p,
      {
        version: 1,
        id: 'batch-02',
        games: [
          {
            id: 'game-0002',
            game: 'english:quiz',
            grade: '2',
            variant: 'unit1',
            started: at,
            finished: true,
            result: { correct: 3, total: 10, mode: 'score' },
            answers: [{ item: 'en:pen:cs-en', right: true, at }],
            practised: [],
          },
        ],
      },
      NOW,
    );
    const one = inGrade(p, '1');
    const two = inGrade(p, '2');
    // The same unit id, other words: each grade its own stars.
    expect(bestStars(one, 'english:quiz', ['unit1'])).toBe(3);
    expect(bestStars(two, 'english:quiz', ['unit1'])).toBe(1);
    expect(bestStars(inGrade(p, '3'), 'english:quiz', ['unit1'])).toBe(0);
    expect(one.recent.map((g) => g.id)).toEqual(['game-0001']);
    expect(two.recent.map((g) => g.id)).toEqual(['game-0002']);
    // Items are shared: the word answered in grade 2 is there in grade 1 too.
    expect(one.items['en:pen:cs-en']).toEqual(two.items['en:pen:cs-en']);
  });

  it('counts only the items a grade takes', () => {
    const p = withItems({ 'en:pen:cs-en': item(4), 'en:owl:cs-en': item(4), 'math:2+3': item(1) });
    expect(subjectCounts(p, now).english.known).toBe(2);
    const counts = subjectCounts(p, now, (key) => key !== 'en:owl:cs-en');
    expect(counts.english.known).toBe(1);
    expect(counts.math.struggling).toBe(1);
  });
});

describe('mastery in words', () => {
  it('4 umím, 2 and 3 učím se, 1 nejde mi, 0 nothing', () => {
    expect([0, 1, 2, 3, 4].map(mastery)).toEqual([
      null,
      'struggling',
      'learning',
      'learning',
      'known',
    ]);
  });
});

describe('stars (A11)', () => {
  it('are the stars the done screen showed: gold 3, silver 2, bronze 1', () => {
    for (const [correct, stars] of [
      [10, 3],
      [7, 2],
      [3, 1],
    ] as const) {
      const p = played({ variant: 'unit1', result: { correct, total: 10, mode: 'score' } });
      expect(bestStars(inGrade(p, '1'), 'english:quiz', ['unit1'])).toBe(stars);
      expect(scoreSummary(correct, 10, '').stars).toBe(stars);
    }
  });

  it('time-scored games too, as their done screen', () => {
    const result = { correct: 4, total: 4, mode: 'pexeso', time: 100 } as const;
    const p = played({ game: 'english:pexeso', variant: 'unit2', result });
    expect(bestStars(inGrade(p, '1'), 'english:pexeso', ['unit2'])).toBe(
      resultSummary(result).stars,
    );
    expect(bestStars(inGrade(p, '1'), 'english:pexeso', ['unit2'])).toBe(2);
  });

  it('0 before the first game, of the word set or variant asked', () => {
    const p = played({ variant: 'unit1', result: { correct: 10, total: 10, mode: 'score' } });
    expect(bestStars(inGrade(p, '1'), 'english:quiz', ['unit2'])).toBe(0);
    expect(bestStars(inGrade(p, '1'), 'english:truefalse', ['unit1'])).toBe(0);
    expect(bestStars(inGrade(emptyProgress(NOW), '1'), 'math:cauldron')).toBe(0);
  });

  it('a card of several variants shows the best of them', () => {
    let p = played({
      game: 'world:clock',
      variant: 'analog',
      result: { correct: 5, total: 10, mode: 'score' },
    });
    p = applyToProgress(
      p,
      {
        version: 1,
        id: 'batch-02',
        games: [
          {
            id: 'game-0002',
            game: 'world:clock',
            grade: '1',
            variant: 'digital',
            started: at,
            finished: true,
            result: { correct: 7, total: 10, mode: 'score' },
            answers: [],
            practised: [],
          },
        ],
      },
      NOW,
    );
    expect(bestStars(inGrade(p, '1'), 'world:clock', ['digital', 'analog'])).toBe(2);
    expect(bestStars(inGrade(p, '1'), 'world:clock', ['analog'])).toBe(1);
  });

  it('none for games whose done screen has none', () => {
    const p = played({ game: 'english:learn', variant: 'unit1' });
    for (const game of STARLESS_GAMES) expect(bestStars(inGrade(p, '1'), game)).toBeNull();
  });

  it('the Pyramid has stars: its result is the accuracy over every cell', () => {
    // 18 cells, 2 mistakes: 16 / 18 = 89 %, silver.
    const p = played({
      game: 'math:pyramids',
      variant: 'addition',
      result: { correct: 16, total: 18, mode: 'score' },
    });
    expect(STARLESS_GAMES).not.toContain('math:pyramids');
    expect(bestStars(inGrade(p, '1'), 'math:pyramids', ['addition', 'mixed'])).toBe(2);
  });
});

describe('stars won per subject ("Můj pokrok")', () => {
  const best = (stars: number) => ({ correct: 1, total: 1, mode: 'score' as const, stars, at });
  it('sums the bests of the menus: every game and variant, never practice, the garden or Learn', () => {
    const progress = {
      best: {
        'english:quiz:unit1': best(3),
        'english:quiz:unit2': best(2),
        'english:pexeso:unit1': best(1),
        'english:learn:unit1': best(3),
        'english:quiz:practice': best(3),
        'english:quiz:garden': best(3),
        'math:pyramids:mixed': best(2),
        'math:cauldron': best(1),
        'math:problems:garden-weed': best(3),
      },
    };
    expect(subjectStars(progress, 'english')).toBe(6);
    expect(subjectStars(progress, 'math')).toBe(3);
    expect(subjectStars(progress, 'world')).toBe(0);
  });
});

describe('words known (A11, A12)', () => {
  it('a word is known when every direction played is at 4', () => {
    const p = withItems({
      'en:cat:cs-en': item(4),
      'en:dog:cs-en': item(4),
      'en:dog:en-cs': item(2),
      'en:hat:say': item(1),
    });
    expect(wordLevel(p, 'cat', now)).toBe(4);
    expect(wordLevel(p, 'dog', now)).toBe(2);
    expect(wordLevel(p, 'hat', now)).toBe(1);
    expect(wordLevel(p, 'cap', now)).toBe(0);
    expect(unitKnown(p, ['cat', 'dog', 'hat', 'cap', 'cat'], now)).toEqual({ known: 1, total: 4 });
  });

  it('a known word past its review interval is "učím se" again, never lower from time', () => {
    const p = withItems({ 'en:cat:cs-en': item(4, '2026-12-05T10:00:00.000Z') });
    expect(wordLevel(p, 'cat', now)).toBe(3);
    expect(unitKnown(p, ['cat'], now).known).toBe(0);
    const long = withItems({ 'en:cat:cs-en': item(4, '2025-11-01T10:00:00.000Z') });
    expect(wordLevel(long, 'cat', now)).toBe(2);
    expect(unitKnown(p, ['cat'], now).known).toBe(0);
  });
});

describe('per subject (A12)', () => {
  it('counts English by word, math by fact, the clock by kind', () => {
    const p = withItems({
      'en:cat:cs-en': item(4),
      'en:cat:en-cs': item(4),
      'en:dog:cs-en': item(3),
      'en:hat:cs-en': item(1),
      'math:7+8': item(4),
      'math:15-9': item(2),
      'clock:analog:to-words:quarter': item(1),
      'en:cap:cs-en': { l: 0, r: 0, w: 0, p: 2 },
    });
    expect(subjectCounts(p, now)).toEqual({
      english: { known: 1, learning: 1, struggling: 1 },
      math: { known: 1, learning: 1, struggling: 0 },
      world: { known: 0, learning: 0, struggling: 1 },
    });
  });

  it('names every subject of the registry', () => {
    expect([...PROGRESS_SUBJECTS].sort()).toEqual(SUBJECTS.map((s) => s.id).sort());
  });
});

describe('this week', () => {
  it('starts on Monday at midnight, local time', () => {
    // Sunday 13 December 2026 at 23:00: the week began on Monday 7 December.
    expect(weekStart(new Date(2026, 11, 13, 23))).toEqual(new Date(2026, 11, 7));
    expect(weekStart(new Date(2026, 11, 14, 0, 30))).toEqual(new Date(2026, 11, 14));
  });

  it('counts the games since Monday and what they practised', () => {
    const local = (d: number, h: number) => new Date(2026, 11, d, h).toISOString();
    const p = {
      recent: [
        { id: 'a', g: 'english:quiz' as const, gr: '2', at: local(6, 20), n: 10 },
        { id: 'b', g: 'math:learn' as const, gr: '2', at: local(7, 0), n: 8 },
        { id: 'c', g: 'world:clock' as const, gr: '2', at: local(12, 9), n: 5 },
      ],
    };
    expect(thisWeek(p, new Date(2026, 11, 13, 12))).toEqual({ games: 2, items: 13 });
    expect(thisWeek({ recent: [] }, new Date(2026, 11, 13, 12))).toEqual({ games: 0, items: 0 });
    expect(lastSubject(p)).toBe('world');
    expect(lastSubject({ recent: [] })).toBeNull();
  });
});
