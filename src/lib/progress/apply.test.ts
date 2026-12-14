import { describe, expect, it } from 'vitest';
import {
  addParentAction,
  applyParentAction,
  applyToHistory,
  applyToProgress,
  batchDays,
  MAX_ITEMS,
  RECENT_DAYS,
  effectiveLevel,
  nextLevel,
  nextMark,
  rebuildProgress,
} from './apply.js';
import type { BatchAnswer, BatchGame, ResultsBatch } from './batch.js';
import { emptyHistory, emptyProgress } from './files.js';

const NOW = '2026-12-13T10:00:00.000Z';

function game(over: Partial<BatchGame> = {}): BatchGame {
  return {
    id: 'game-0001',
    game: 'english:quiz',
    grade: '2',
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

  it('a known item past its review interval counts as 3, past twice as 2 (spaced review)', () => {
    const last = '2026-12-01T00:00:00.000Z';
    expect(effectiveLevel({ l: 4, t: last }, Date.parse('2026-12-07T23:00:00.000Z'))).toBe(4);
    expect(effectiveLevel({ l: 4, t: last }, Date.parse('2026-12-08T00:00:00.000Z'))).toBe(3);
    expect(effectiveLevel({ l: 4, t: last }, Date.parse('2026-12-15T00:00:00.000Z'))).toBe(2);
    expect(effectiveLevel({ l: 2, t: last }, Date.parse('2027-06-01T00:00:00.000Z'))).toBe(2);
  });
});

describe('sticker mark (A14, F5)', () => {
  /** The marks along a path of answers on one item. */
  function path(answers: boolean[]) {
    let p = emptyProgress(NOW);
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
    let p = emptyProgress(NOW);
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
    expect(rebuildProgress(days, NOW).items['math:3+4']).toEqual(p.items['math:3+4']);
    expect(p.items['math:3+4'].s).toBe(3);
  });
});

describe('applyToProgress', () => {
  it('counts answers, sets levels and keeps the best result', () => {
    const p = applyToProgress(emptyProgress(NOW), batch('batch-0001', game()), NOW);
    expect(p.items['en:jacket:cs-en']).toEqual({ l: 2, r: 1, w: 0, t: '2026-12-13T09:50:10.000Z' });
    expect(p.items['en:hat:cs-en']).toMatchObject({ l: 1, r: 0, w: 1 });
    expect(p.best['2']['english:quiz']).toMatchObject({ correct: 1, total: 2, stars: 1 });
    expect(p.applied).toEqual(['batch-0001']);

    const better = game({ id: 'game-0002', result: { correct: 2, total: 2, mode: 'score' } });
    const worse = game({ id: 'game-0003', result: { correct: 0, total: 2, mode: 'score' } });
    const q = applyToProgress(p, batch('batch-0002', better, worse), NOW);
    expect(q.best['2']['english:quiz']).toMatchObject({ correct: 2, stars: 3 });
    expect(q.items['en:jacket:cs-en'].l).toBe(4);
  });

  it('stores a batch sent twice once', () => {
    const b = batch('batch-0001', game());
    const once = applyToProgress(emptyProgress(NOW), b, NOW);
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
    const p = applyToProgress(emptyProgress(NOW), batch('batch-0001', learn, pexeso), NOW);
    expect(Object.keys(p.best['2']).sort()).toEqual(['english:pexeso', 'math:learn:addition']);
    expect(p.best['2']['english:pexeso'].stars).toBe(3);
    expect(p.items['en:hat:cs-en']).toEqual({ l: 0, r: 0, w: 0, p: 1 });
  });

  it('keeps best results per grade and items for all grades', () => {
    // unit1 of grade 1 and unit1 of grade 2 are other words: each grade its own best.
    const one = game({ id: 'game-g1', grade: '1', variant: 'unit1' });
    const two = game({
      id: 'game-g2',
      grade: '2',
      variant: 'unit1',
      result: { correct: 2, total: 2, mode: 'score' },
      answers: [{ item: 'en:jacket:cs-en', right: true, at: '2026-12-13T09:55:00.000Z' }],
    });
    const p = applyToProgress(emptyProgress(NOW), batch('batch-0001', one, two), NOW);
    expect(p.best['1']['english:quiz:unit1'].stars).toBe(1);
    expect(p.best['2']['english:quiz:unit1'].stars).toBe(3);
    // The same word answered in both grades is one item: right twice, level 3.
    expect(p.items['en:jacket:cs-en']).toMatchObject({ l: 3, r: 2 });
    expect(p.recent?.map((g) => g.gr)).toEqual(['1', '2']);
  });

  it('does not change the progress it is given', () => {
    const p = emptyProgress(NOW);
    applyToProgress(p, batch('batch-0001', game()), NOW);
    expect(p).toEqual(emptyProgress(NOW));
  });
});

describe('reuse', () => {
  it('gives the same result, changing the given progress in place', () => {
    const b = batch('batch-0001', game());
    const kept = applyToProgress(emptyProgress(NOW), b, NOW);
    const own = emptyProgress(NOW);
    const reused = applyToProgress(own, b, NOW, { reuse: true });
    expect(reused).toEqual(kept);
    expect(reused).not.toBe(own);
    expect(own.items).toBe(reused.items);
  });
});

describe('item cap', () => {
  it('counts no new items past MAX_ITEMS, known ones still', () => {
    const full = emptyProgress(NOW);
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
  it('gives the progress the batches gave, every grade in one', () => {
    const b1 = batch('batch-0001', game({ started: '2026-11-30T09:00:00.000Z' }));
    const b2 = batch('batch-0002', game({ id: 'game-0002', grade: '1' }));
    let progress = emptyProgress(NOW);
    let nov = emptyHistory('2026-11-30');
    let dec = emptyHistory('2026-12-13');
    for (const b of [b1, b2]) {
      progress = applyToProgress(progress, b, NOW);
      nov = applyToHistory(nov, b);
      dec = applyToHistory(dec, b);
    }
    const rebuilt = rebuildProgress([dec, nov], NOW);
    expect(rebuilt.items).toEqual(progress.items);
    expect(rebuilt.best).toEqual(progress.best);
    expect(Object.keys(rebuilt.best).sort()).toEqual(['1', '2']);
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
    let p = applyToProgress(emptyProgress(NOW), batch('batch-0001', first), NOW);
    p = applyToProgress(p, batch('batch-0002', rest, learn), NOW);
    expect(p.recent).toEqual([
      {
        id: 'game-0002',
        g: 'english:learn',
        gr: '2',
        at: '2026-12-13T09:40:00.000Z',
        n: 2,
        f: 1,
      },
      // F6: finished, right answers and stars, for the day's challenges.
      {
        id: 'game-0001',
        g: 'english:quiz',
        gr: '2',
        at: '2026-12-13T09:50:00.000Z',
        n: 3,
        f: 1,
        r: 2,
        s: 1,
      },
    ]);
  });

  it(`keeps only the last ${RECENT_DAYS} days; a file without recent reads as none`, () => {
    const old = game({ id: 'game-0003', started: '2026-12-01T09:00:00.000Z' });
    const withoutRecent = emptyProgress(NOW);
    delete withoutRecent.recent;
    const p = applyToProgress(withoutRecent, batch('batch-0001', old, game()), NOW);
    expect(p.recent?.map((r) => r.id)).toEqual(['game-0001']);
  });
});

describe('known since (k, F3)', () => {
  const answer = (right: boolean, at: string): BatchAnswer => ({ item: 'math:7+8', right, at });
  const play = (...answers: BatchAnswer[]) =>
    applyToProgress(
      emptyProgress(NOW),
      batch('batch-k', game({ answers, game: 'math:problems' })),
      NOW,
    ).items['math:7+8'];

  it('is set when an item reaches 4 and kept while it stays there', () => {
    const t = (m: number) => `2026-12-13T09:5${m}:00.000Z`;
    expect(play(answer(true, t(1)))).not.toHaveProperty('k');
    expect(play(answer(true, t(1)), answer(true, t(2)), answer(true, t(3)))).toMatchObject({
      l: 4,
      k: t(3),
    });
    expect(
      play(answer(true, t(1)), answer(true, t(2)), answer(true, t(3)), answer(true, t(4))).k,
    ).toBe(t(3));
  });

  it('is gone below 4', () => {
    const t = (m: number) => `2026-12-13T09:5${m}:00.000Z`;
    const item = play(
      answer(true, t(1)),
      answer(true, t(2)),
      answer(true, t(3)),
      answer(false, t(4)),
    );
    expect(item).toMatchObject({ l: 2 });
    expect(item).not.toHaveProperty('k');
  });
});

describe('parent actions (F3)', () => {
  const at = '2026-12-13T11:00:00.000Z';
  const base = applyToProgress(emptyProgress(NOW), batch('batch-0001', game()), NOW);

  it('"known" sets level 4 now, keeping the counts', () => {
    const p = applyParentAction(base, { item: 'en:hat:cs-en', action: 'known', at });
    expect(p.items['en:hat:cs-en']).toEqual({ l: 4, r: 0, w: 1, t: at, k: at, s: 2 });
    expect(base.items['en:hat:cs-en'].l).toBe(1);
    const fresh = applyParentAction(base, { item: 'math:7+8', action: 'known', at });
    expect(fresh.items['math:7+8']).toEqual({ l: 4, r: 0, w: 0, t: at, k: at, s: 2 });
  });

  it('"known" gives the album sticker as reached, an Odvážlivec stays one', () => {
    // "nejde mi" (s 1) marked known by the parent: reached, not Odvážlivec.
    expect(base.items['en:hat:cs-en'].s).toBe(1);
    const p = applyParentAction(base, { item: 'en:hat:cs-en', action: 'known', at });
    expect(p.items['en:hat:cs-en'].s).toBe(2);
    const brave = {
      ...base,
      items: { ...base.items, 'en:hat:cs-en': { l: 2, r: 2, w: 1, s: 3 as const } },
    };
    expect(
      applyParentAction(brave, { item: 'en:hat:cs-en', action: 'known', at }).items['en:hat:cs-en']
        .s,
    ).toBe(3);
  });

  it('"reset" forgets the item: level 0, no counts', () => {
    const p = applyParentAction(base, { item: 'en:hat:cs-en', action: 'reset', at });
    expect(p.items).not.toHaveProperty('en:hat:cs-en');
    expect(applyParentAction(p, { item: 'en:hat:cs-en', action: 'reset', at })).toBe(p);
  });

  it('are kept in the day history once, in time order', () => {
    const a = { item: 'en:hat:cs-en', action: 'known', at } as const;
    const b = { item: 'math:7+8', action: 'reset', at: '2026-12-13T10:30:00.000Z' } as const;
    const h = addParentAction(addParentAction(emptyHistory('2026-12-13'), a), b);
    expect(h.actions).toEqual([b, a]);
    expect(addParentAction(h, a)).toBe(h);
  });

  it('rebuild replays them between the games, in time order', () => {
    const b1 = batch('batch-0001', game());
    const b2 = batch(
      'batch-0002',
      game({
        id: 'game-0002',
        started: '2026-12-13T12:00:00.000Z',
        answers: [{ item: 'en:hat:cs-en', right: false, at: '2026-12-13T12:00:10.000Z' }],
      }),
    );
    const known = { item: 'en:hat:cs-en', action: 'known', at } as const;
    const reset = { item: 'en:jacket:cs-en', action: 'reset', at } as const;
    let progress = applyToProgress(emptyProgress(NOW), b1, NOW);
    progress = applyParentAction(applyParentAction(progress, known), reset);
    progress = applyToProgress(progress, b2, NOW);
    let day = applyToHistory(applyToHistory(emptyHistory('2026-12-13'), b1), b2);
    day = addParentAction(addParentAction(day, known), reset);
    const rebuilt = rebuildProgress([day], NOW);
    expect(rebuilt.items).toEqual(progress.items);
    // Known at 11:00, wrong at 12:00: two down.
    expect(rebuilt.items['en:hat:cs-en']).toMatchObject({ l: 2, r: 0, w: 2 });
    expect(rebuilt.items).not.toHaveProperty('en:jacket:cs-en');
  });
});
