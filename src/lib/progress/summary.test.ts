import { describe, expect, it } from 'vitest';
import { SUBJECTS } from '../curriculum/games.js';
import { scoreSummary, resultSummary } from '../data/scoring.js';
import { applyToProgress } from './apply.js';
import type { BatchGame } from './batch.js';
import { emptyProgress, type ItemProgress, type ProgressFile } from './files.js';
import {
  bestStars,
  lastSubject,
  mastery,
  PROGRESS_SUBJECTS,
  STARLESS_GAMES,
  subjectCounts,
  thisWeek,
  unitKnown,
  weekStart,
  wordLevel,
} from './summary.js';

const NOW = '2026-12-13T10:00:00.000Z';
const now = Date.parse(NOW);
const at = '2026-12-12T10:00:00.000Z';

const withItems = (items: Record<string, ItemProgress>): ProgressFile => ({
  ...emptyProgress('1', NOW),
  items,
});
const item = (l: number, t = at): ItemProgress => ({ l, r: 1, w: 0, t });

function played(game: Partial<BatchGame>): ProgressFile {
  const g: BatchGame = {
    id: 'game-0001',
    game: 'english:quiz',
    started: at,
    finished: true,
    answers: [],
    practised: [],
    ...game,
  };
  return applyToProgress(emptyProgress('1', NOW), { version: 1, id: 'batch-01', games: [g] }, NOW);
}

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
      expect(bestStars(p, 'english:quiz', ['unit1'])).toBe(stars);
      expect(scoreSummary(correct, 10, '').stars).toBe(stars);
    }
  });

  it('time-scored games too, as their done screen', () => {
    const result = { correct: 4, total: 4, mode: 'pexeso', time: 100 } as const;
    const p = played({ game: 'english:pexeso', variant: 'unit2', result });
    expect(bestStars(p, 'english:pexeso', ['unit2'])).toBe(resultSummary(result).stars);
    expect(bestStars(p, 'english:pexeso', ['unit2'])).toBe(2);
  });

  it('0 before the first game, of the word set or variant asked', () => {
    const p = played({ variant: 'unit1', result: { correct: 10, total: 10, mode: 'score' } });
    expect(bestStars(p, 'english:quiz', ['unit2'])).toBe(0);
    expect(bestStars(p, 'english:truefalse', ['unit1'])).toBe(0);
    expect(bestStars(emptyProgress('1', NOW), 'math:cauldron')).toBe(0);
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
    expect(bestStars(p, 'world:clock', ['digital', 'analog'])).toBe(2);
    expect(bestStars(p, 'world:clock', ['analog'])).toBe(1);
  });

  it('none for games whose done screen has none', () => {
    const p = played({ game: 'math:pyramids', variant: 'addition' });
    for (const game of STARLESS_GAMES) expect(bestStars(p, game)).toBeNull();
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

  it('a known word not seen for 14 days is "učím se" again', () => {
    const p = withItems({ 'en:cat:cs-en': item(4, '2026-11-01T10:00:00.000Z') });
    expect(wordLevel(p, 'cat', now)).toBe(3);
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
    const p: Pick<ProgressFile, 'recent'> = {
      recent: [
        { id: 'a', g: 'english:quiz', at: local(6, 20), n: 10 },
        { id: 'b', g: 'math:learn', at: local(7, 0), n: 8 },
        { id: 'c', g: 'world:clock', at: local(12, 9), n: 5 },
      ],
    };
    expect(thisWeek(p, new Date(2026, 11, 13, 12))).toEqual({ games: 2, items: 13 });
    expect(thisWeek({}, new Date(2026, 11, 13, 12))).toEqual({ games: 0, items: 0 });
    expect(lastSubject(p)).toBe('world');
    expect(lastSubject({})).toBeNull();
  });
});
