import { describe, expect, it } from 'vitest';
import {
  applyToHistory,
  applyToProgress,
  batchDays,
  MAX_ITEMS,
  RECENT_DAYS,
  currentLevel,
  nextLevel,
  nextMark,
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
  it('a first answer sets 2 when right, 1 when wrong', () => {
    expect(nextLevel(0, true)).toBe(2);
    expect(nextLevel(0, false)).toBe(1);
  });

  it('then goes one up when right, two down when wrong, never below 1', () => {
    expect([1, 2, 3, 4].map((l) => nextLevel(l, true))).toEqual([2, 3, 4, 4]);
    expect([1, 2, 3, 4].map((l) => nextLevel(l, false))).toEqual([1, 1, 1, 2]);
  });

  it('a known item not seen for 14 days counts as 3', () => {
    const last = '2026-12-01T00:00:00.000Z';
    expect(currentLevel({ l: 4, t: last }, Date.parse('2026-12-14T23:00:00.000Z'))).toBe(4);
    expect(currentLevel({ l: 4, t: last }, Date.parse('2026-12-15T00:00:00.000Z'))).toBe(3);
    expect(currentLevel({ l: 2, t: last }, Date.parse('2027-06-01T00:00:00.000Z'))).toBe(2);
  });
});

describe('sticker mark (A14, F5)', () => {
  /** The marks along a path of answers on one item. */
  function path(answers: boolean[]) {
    let p = emptyProgress('2', NOW);
    const marks: (number | undefined)[] = [];
    answers.forEach((right, i) => {
      const at = `2026-12-13T09:5${i}:00.000Z`;
      const g = game({ id: `game-000${i}`, answers: [{ item: 'math:3+4', right, at }] });
      p = applyToProgress(p, batch(`batch-000${i}`, g), NOW);
      marks.push(p.items['math:3+4'].s);
    });
    return { marks, levels: p.items['math:3+4'] };
  }

  it('notes "nejde mi" and makes it Odvážlivec on reaching "umím"', () => {
    // 1, 2, 3, 4: hard first, then known.
    expect(path([false, true, true, true]).marks).toEqual([1, 1, 1, 3]);
  });

  it('a plain "umím" without "nejde mi" on the way', () => {
    expect(path([true, true, true]).marks).toEqual([undefined, undefined, 2]);
    // Hard after being known: the sticker stays, no Odvážlivec later.
    expect(path([true, true, true, false, false, true, true, true]).marks).toEqual([
      undefined,
      undefined,
      2,
      2,
      2,
      2,
      2,
      2,
    ]);
  });

  it('never goes back; an item from before the mark counts its level', () => {
    expect(nextMark({ l: 4, s: 3 }, 1)).toBe(3);
    expect(nextMark({ l: 2, s: 2 }, 1)).toBe(2);
    expect(nextMark({ l: 1 }, 2)).toBe(1);
    expect(nextMark({ l: 4 }, 2)).toBe(2);
    expect(nextMark({ l: 3 }, 4)).toBe(2);
    expect(nextMark({ l: 3, s: 1 }, 4)).toBe(3);
    expect(nextMark({ l: 0 }, 2)).toBeUndefined();
  });

  it('is rebuilt from history', () => {
    let p = emptyProgress('2', NOW);
    const days = [false, true, true, true].map((right, i) => {
      const at = `2026-12-1${i}T09:00:00.000Z`;
      const g = game({
        id: `game-000${i}`,
        started: at,
        answers: [{ item: 'math:3+4', right, at }],
      });
      p = applyToProgress(p, batch(`batch-000${i}`, g), NOW);
      return applyToHistory(emptyHistory(at.slice(0, 10)), batch(`batch-000${i}`, g));
    });
    expect(rebuildProgress('2', days, NOW).items['math:3+4']).toEqual(p.items['math:3+4']);
    expect(p.items['math:3+4'].s).toBe(3);
  });
});

describe('applyToProgress', () => {
  it('counts answers, sets levels and keeps the best result', () => {
    const p = applyToProgress(emptyProgress('2', NOW), batch('batch-0001', game()), NOW);
    expect(p.items['en:jacket:cs-en']).toEqual({ l: 2, r: 1, w: 0, t: '2026-12-13T09:50:10.000Z' });
    expect(p.items['en:hat:cs-en']).toMatchObject({ l: 1, r: 0, w: 1 });
    expect(p.best['english:quiz']).toMatchObject({ correct: 1, total: 2, stars: 1 });
    expect(p.applied).toEqual(['batch-0001']);

    const better = game({ id: 'game-0002', result: { correct: 2, total: 2, mode: 'score' } });
    const worse = game({ id: 'game-0003', result: { correct: 0, total: 2, mode: 'score' } });
    const q = applyToProgress(p, batch('batch-0002', better, worse), NOW);
    expect(q.best['english:quiz']).toMatchObject({ correct: 2, stars: 3 });
    expect(q.items['en:jacket:cs-en'].l).toBe(4);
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
    expect(p.items['en:hat:cs-en']).toEqual({ l: 0, r: 0, w: 0, p: 1 });
  });

  it('does not change the progress it is given', () => {
    const p = emptyProgress('2', NOW);
    applyToProgress(p, batch('batch-0001', game()), NOW);
    expect(p).toEqual(emptyProgress('2', NOW));
  });
});

describe('reuse', () => {
  it('gives the same result, changing the given progress in place', () => {
    const b = batch('batch-0001', game());
    const kept = applyToProgress(emptyProgress('2', NOW), b, NOW);
    const own = emptyProgress('2', NOW);
    const reused = applyToProgress(own, b, NOW, { reuse: true });
    expect(reused).toEqual(kept);
    expect(reused).not.toBe(own);
    expect(own.items).toBe(reused.items);
  });
});

describe('item cap', () => {
  it('counts no new items past MAX_ITEMS, known ones still', () => {
    const full = emptyProgress('2', NOW);
    for (let i = 0; i < MAX_ITEMS; i++) full.items[`math:${i}+1`] = { l: 2, r: 1, w: 0 };
    const answers = [
      { item: 'math:0+1', right: true, at: '2026-12-13T09:50:10.000Z' },
      { item: 'math:9999+1', right: true, at: '2026-12-13T09:50:10.000Z' },
    ];
    const p = applyToProgress(full, batch('batch-0001', game({ answers })), NOW);
    expect(Object.keys(p.items)).toHaveLength(MAX_ITEMS);
    expect(p.items['math:0+1'].l).toBe(3);
    expect(p.items['math:9999+1']).toBeUndefined();
  });
});

describe('applyToHistory', () => {
  it('adds the games of its day and merges a game sent in parts', () => {
    const first = game({ finished: false, result: undefined, answers: [game().answers[0]] });
    const rest = game({ answers: [game().answers[1]] });
    let h = applyToHistory(emptyHistory('2026-12-13'), batch('batch-0001', first));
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

  it('leaves games of other days out', () => {
    const old = game({ id: 'game-0009', started: '2026-12-12T23:59:00.000Z' });
    const b = batch('batch-0001', game(), old);
    expect(batchDays(b)).toEqual(['2026-12-12', '2026-12-13']);
    expect(applyToHistory(emptyHistory('2026-12-13'), b).games.map((g) => g.id)).toEqual([
      'game-0001',
    ]);
  });
});

describe('rebuildProgress', () => {
  it('gives the progress the batches gave', () => {
    const b1 = batch('batch-0001', game({ started: '2026-11-30T09:00:00.000Z' }));
    const b2 = batch('batch-0002', game({ id: 'game-0002' }));
    let progress = emptyProgress('2', NOW);
    let nov = emptyHistory('2026-11-30');
    let dec = emptyHistory('2026-12-13');
    for (const b of [b1, b2]) {
      progress = applyToProgress(progress, b, NOW);
      nov = applyToHistory(nov, b);
      dec = applyToHistory(dec, b);
    }
    const rebuilt = rebuildProgress('2', [dec, nov], NOW);
    expect(rebuilt.items).toEqual(progress.items);
    expect(rebuilt.best).toEqual(progress.best);
    expect(rebuilt.recent).toEqual(progress.recent);
    expect([...rebuilt.applied].sort()).toEqual([...progress.applied].sort());
  });
});

describe('recent games (Tento týden)', () => {
  it('notes each game once, adding the parts of a game sent in parts', () => {
    const first = game({ finished: false, result: undefined });
    const rest = game({
      answers: [{ item: 'en:cap:cs-en', right: true, at: '2026-12-13T09:51:00.000Z' }],
      practised: [],
    });
    const learn = game({
      id: 'game-0002',
      game: 'english:learn',
      started: '2026-12-13T09:40:00.000Z',
      result: undefined,
      answers: [],
      practised: ['en:cap:cs-en', 'en:hat:cs-en'],
    });
    let p = applyToProgress(emptyProgress('2', NOW), batch('batch-0001', first), NOW);
    p = applyToProgress(p, batch('batch-0002', rest, learn), NOW);
    expect(p.recent).toEqual([
      { id: 'game-0002', g: 'english:learn', at: '2026-12-13T09:40:00.000Z', n: 2 },
      { id: 'game-0001', g: 'english:quiz', at: '2026-12-13T09:50:00.000Z', n: 3 },
    ]);
  });

  it(`keeps only the last ${RECENT_DAYS} days; a file without recent reads as none`, () => {
    const old = game({ id: 'game-0003', started: '2026-12-01T09:00:00.000Z' });
    const withoutRecent = emptyProgress('2', NOW);
    delete withoutRecent.recent;
    const p = applyToProgress(withoutRecent, batch('batch-0001', old, game()), NOW);
    expect(p.recent?.map((r) => r.id)).toEqual(['game-0001']);
  });
});
