import { describe, expect, it } from 'vitest';
import {
  applyToHistory,
  applyToProgress,
  batchMonths,
  currentLevel,
  nextLevel,
  rebuildProgress,
} from './apply.js';
import type { BatchGame, ResultsBatch } from './batch.js';
import { emptyHistory, emptyProgress } from './files.js';

const NOW = '2026-12-13T10:00:00.000Z';

function game(over: Partial<BatchGame> = {}): BatchGame {
  return {
    id: 'game-0001',
    game: 'english:quiz',
    started: '2026-12-13T09:50:00.000Z',
    finished: true,
    result: { correct: 1, total: 2, mode: 'score' },
    seconds: 40,
    answers: [
      { item: 'en:jacket:cs-en', right: true, at: '2026-12-13T09:50:10.000Z' },
      { item: 'en:hat:cs-en', right: false, at: '2026-12-13T09:50:20.000Z' },
    ],
    practised: [],
    ...over,
  };
}

const batch = (id: string, ...games: BatchGame[]): ResultsBatch => ({ version: 1, id, games });

describe('mastery (A10)', () => {
  it('goes one up when right, two down when wrong, never below 1', () => {
    expect([0, 1, 3, 4].map((l) => nextLevel(l, true))).toEqual([1, 2, 4, 4]);
    expect([0, 1, 2, 4].map((l) => nextLevel(l, false))).toEqual([1, 1, 1, 2]);
  });

  it('a known item not seen for 14 days counts as 3', () => {
    const last = '2026-12-01T00:00:00.000Z';
    expect(currentLevel({ level: 4, last }, Date.parse('2026-12-14T23:00:00.000Z'))).toBe(4);
    expect(currentLevel({ level: 4, last }, Date.parse('2026-12-15T00:00:00.000Z'))).toBe(3);
    expect(currentLevel({ level: 2, last }, Date.parse('2027-06-01T00:00:00.000Z'))).toBe(2);
  });
});

describe('applyToProgress', () => {
  it('counts answers, sets levels and keeps the best result', () => {
    const p = applyToProgress(emptyProgress('2', NOW), batch('batch-0001', game()), NOW);
    expect(p.items['en:jacket:cs-en']).toEqual({
      level: 1,
      right: 1,
      wrong: 0,
      practised: 0,
      last: '2026-12-13T09:50:10.000Z',
    });
    expect(p.items['en:hat:cs-en']).toMatchObject({ level: 1, right: 0, wrong: 1 });
    expect(p.best['english:quiz']).toMatchObject({ correct: 1, total: 2, stars: 1 });
    expect(p.months).toEqual(['2026-12']);
    expect(p.applied).toEqual(['batch-0001']);

    const better = game({ id: 'game-0002', result: { correct: 2, total: 2, mode: 'score' } });
    const worse = game({ id: 'game-0003', result: { correct: 0, total: 2, mode: 'score' } });
    const q = applyToProgress(p, batch('batch-0002', better, worse), NOW);
    expect(q.best['english:quiz']).toMatchObject({ correct: 2, stars: 3 });
    expect(q.items['en:jacket:cs-en'].level).toBe(3);
  });

  it('stores a batch sent twice once', () => {
    const b = batch('batch-0001', game());
    const once = applyToProgress(emptyProgress('2', NOW), b, NOW);
    expect(applyToProgress(once, b, '2026-12-13T11:00:00.000Z')).toBe(once);
  });

  it('keeps best results per variant; practised items keep their level', () => {
    const learn = game({
      game: 'math:learn',
      variant: 'addition',
      answers: [],
      result: { correct: 9, total: 10, mode: 'score' },
    });
    const pexeso = game({
      id: 'game-0002',
      game: 'english:pexeso',
      answers: [],
      practised: ['en:hat:cs-en'],
      result: { correct: 4, total: 4, mode: 'pexeso', time: 30 },
    });
    const p = applyToProgress(emptyProgress('2', NOW), batch('batch-0001', learn, pexeso), NOW);
    expect(Object.keys(p.best).sort()).toEqual(['english:pexeso', 'math:learn:addition']);
    expect(p.best['english:pexeso'].stars).toBe(3);
    expect(p.items['en:hat:cs-en']).toMatchObject({ level: 0, practised: 1, last: null });
  });

  it('does not change the progress it is given', () => {
    const p = emptyProgress('2', NOW);
    applyToProgress(p, batch('batch-0001', game()), NOW);
    expect(p).toEqual(emptyProgress('2', NOW));
  });
});

describe('applyToHistory', () => {
  it('adds the games of its month and merges a game sent in parts', () => {
    const first = game({ finished: false, result: undefined, answers: [game().answers[0]] });
    const rest = game({ answers: [game().answers[1]] });
    let h = applyToHistory(emptyHistory('2026-12'), batch('batch-0001', first));
    h = applyToHistory(h, batch('batch-0002', rest));
    h = applyToHistory(h, batch('batch-0002', rest));
    expect(h.games).toHaveLength(1);
    expect(h.games[0]).toMatchObject({
      finished: true,
      result: { correct: 1, total: 2 },
      batches: ['batch-0001', 'batch-0002'],
    });
    expect(h.games[0].answers).toEqual(game().answers);
  });

  it('leaves games of other months out', () => {
    const old = game({ id: 'game-0009', started: '2026-11-30T23:59:00.000Z' });
    const b = batch('batch-0001', game(), old);
    expect(batchMonths(b)).toEqual(['2026-11', '2026-12']);
    expect(applyToHistory(emptyHistory('2026-12'), b).games.map((g) => g.id)).toEqual([
      'game-0001',
    ]);
  });
});

describe('rebuildProgress', () => {
  it('gives the progress the batches gave', () => {
    const b1 = batch('batch-0001', game({ started: '2026-11-30T09:00:00.000Z' }));
    const b2 = batch('batch-0002', game({ id: 'game-0002' }));
    let progress = emptyProgress('2', NOW);
    let nov = emptyHistory('2026-11');
    let dec = emptyHistory('2026-12');
    for (const b of [b1, b2]) {
      progress = applyToProgress(progress, b, NOW);
      nov = applyToHistory(nov, b);
      dec = applyToHistory(dec, b);
    }
    expect(rebuildProgress('2', [dec, nov], NOW)).toEqual(progress);
  });
});
