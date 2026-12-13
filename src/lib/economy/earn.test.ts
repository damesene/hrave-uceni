import { describe, expect, it } from 'vitest';
import { emptyNest } from '../nest/state.js';
import type { ItemProgress } from '../progress/files.js';
import { challengeDone, challengeKey, dailyChallenges, dayGames } from './challenges.js';
import { applyEarnings, awardsOf, earnBatch } from './earn.js';
import { DAILY_GAME_CAP, EARN, EARN_WINDOW_DAYS } from './numbers.js';
import { batchOf, NOW, ISO, progress, quiz, wallet } from './test-helpers.js';

const earn = (
  games: Parameters<typeof batchOf>[1][],
  over: Partial<Parameters<typeof earnBatch>[0]> = {},
) =>
  earnBatch({
    wallet: wallet(),
    progress: progress(),
    batch: batchOf('batch-0001', ...games),
    now: NOW,
    login: 'anicka',
    ...over,
  });

const gameLines = (r: ReturnType<typeof earnBatch>) => r.entries.filter((e) => e.why === 'game');

describe('earning acorns (F6)', () => {
  it('pays a finished game 1, a good one (2 or 3 stars) 1 more', () => {
    const bronze = quiz({ id: 'game-bronze' }, 1, 2);
    const gold = quiz({ id: 'game-gold' }, 2, 2);
    const r = earn([bronze, gold]);
    expect(gameLines(r).map((e) => [e.game, e.n])).toEqual([
      ['game-bronze', EARN.finished],
      ['game-gold', EARN.finished + EARN.good],
    ]);
    // Every line names its batch and the child's local day (tz +60).
    expect(gameLines(r)[0]).toMatchObject({ b: 'batch-0001', d: '2026-12-13', at: ISO });
  });

  it('pays nothing for a game not finished yet, and nothing twice for a batch', () => {
    const half = quiz({ finished: false, result: undefined });
    expect(earn([half]).entries).toEqual([]);
    const first = earn([quiz({ id: 'game-once' })]);
    const again = earnBatch({
      wallet: wallet(),
      progress: first.progress,
      batch: batchOf('batch-0001', quiz({ id: 'game-once' })),
      now: NOW,
      login: 'anicka',
    });
    expect(again.entries).toEqual([]);
    expect(again.progress).toBe(first.progress);
  });

  it('pays a practice round 1 more only when something got better', () => {
    const items: Record<string, ItemProgress> = { 'en:cat:cs-en': { l: 1, r: 0, w: 2 } };
    const practice = (right: boolean) =>
      quiz({
        variant: 'practice',
        result: { correct: right ? 1 : 0, total: 1, mode: 'score' },
        answers: [{ item: 'en:cat:cs-en', right, at: '2026-12-13T09:50:00.000Z' }],
      });
    expect(gameLines(earn([practice(true)], { progress: progress({ items }) }))[0].n).toBe(2);
    expect(gameLines(earn([practice(false)], { progress: progress({ items }) }))[0].n).toBe(1);
  });

  it('pays each Odvážlivec (from "nejde mi" to "umím") 3', () => {
    const items: Record<string, ItemProgress> = {
      'math:7+8': { l: 3, r: 2, w: 1, s: 1, t: '2026-12-12T10:00:00.000Z' },
      'math:6+9': { l: 3, r: 2, w: 1, s: 1, t: '2026-12-12T10:00:00.000Z' },
    };
    const game = quiz({
      game: 'math:problems',
      result: { correct: 2, total: 2, mode: 'score' },
      answers: [
        { item: 'math:7+8', right: true, at: '2026-12-13T09:50:00.000Z' },
        { item: 'math:6+9', right: true, at: '2026-12-13T09:50:05.000Z' },
      ],
    });
    const r = earn([game], { progress: progress({ items }) });
    expect(gameLines(r)[0].n).toBe(EARN.finished + EARN.good + 2 * EARN.brave);
  });

  it(`stops at ${DAILY_GAME_CAP} from games in the child's local day, and marks the line`, () => {
    const games = Array.from({ length: 9 }, (_, i) => quiz({ id: `game-cap-${i}` }, 2, 2));
    const r = earn(games);
    const lines = gameLines(r);
    expect(lines.reduce((s, e) => s + e.n, 0)).toBe(DAILY_GAME_CAP);
    // Every game still has its line (it counts as played), the last ones at 0.
    expect(lines).toHaveLength(9);
    expect(lines.at(-1)).toMatchObject({ n: 0, capped: 1 });
    // The award shown on its done screen says so (a challenge it finished may still pay).
    expect(awardsOf(r.entries).get('game-cap-8')).toMatchObject({ capped: true });
    // What the wallet already counted that day counts too.
    const nearly = earn([quiz({ id: 'game-late' }, 2, 2)], {
      wallet: wallet({ days: { '2026-12-13': { g: DAILY_GAME_CAP - 1, c: [] } } }),
    });
    expect(gameLines(nearly)[0]).toMatchObject({ n: 1, capped: 1 });
  });

  it('counts the day in the child’s zone: 23:30 UTC is tomorrow in Prague', () => {
    const late = quiz({ started: '2026-12-12T23:30:00.000Z', tz: 60 });
    const utc = quiz({ started: '2026-12-12T23:30:00.000Z', tz: 0 });
    expect(gameLines(earn([late]))[0].d).toBe('2026-12-13');
    expect(gameLines(earn([utc]))[0].d).toBe('2026-12-12');
    // A full day yesterday does not cap today.
    const r = earn([late], {
      wallet: wallet({ days: { '2026-12-12': { g: DAILY_GAME_CAP, c: [] } } }),
    });
    expect(gameLines(r)[0].n).toBe(1);
  });

  it(`pays nothing for a game more than ${EARN_WINDOW_DAYS} days old (a long offline queue), but counts it`, () => {
    const old = quiz({ started: '2026-12-01T10:00:00.000Z' });
    expect(gameLines(earn([old]))[0]).toMatchObject({ n: 0, d: '2026-12-01' });
    expect(earn([old]).entries.filter((e) => e.why === 'challenge')).toEqual([]);
  });

  it('applies the lines to the wallet once: acorns, games, the day, an arrangement of owned things', () => {
    const r = earn([quiz({ id: 'game-a' }, 2, 2)]);
    const w = applyEarnings(wallet({ nest: emptyNest() }), r.entries, 'batch-0001', ISO, {
      worn: { head: 'crown', bubble: null },
      placed: {},
    });
    expect(w).toMatchObject({ acorns: 2, games: 1, days: { '2026-12-13': { g: 2, c: [], f: 1 } } });
    expect(w.applied).toEqual(['batch-0001']);
    // Not owned: not worn. Taken off: taken off.
    expect(w.nest.worn.head).toBeNull();
    expect(w.nest.worn.bubble).toBeNull();
    expect(applyEarnings(w, r.entries, 'batch-0001', ISO)).toBe(w);
  });

  it('puts on the active tricks of an arrangement, only owned ones', () => {
    const nest = { ...emptyNest(), owned: [...emptyNest().owned, 'trick-hoot'] };
    const w = applyEarnings(wallet({ nest }), [], 'batch-0002', ISO, {
      worn: {},
      placed: {},
      tricks: ['trick-hoot', 'trick-spin'],
    });
    expect(w.nest.tricks).toEqual(['trick-hoot']);
    // Without tricks (an older page): the active ones stay.
    const kept = applyEarnings(w, [], 'batch-0003', ISO, { worn: {}, placed: {} });
    expect(kept.nest.tricks).toEqual(['trick-hoot']);
  });

  it('pays a finished daily challenge 2, once, outside the cap', () => {
    // Three finished games make the "games" challenge whatever the day's three are.
    const games = Array.from({ length: 3 }, (_, i) => quiz({ id: `game-ch-${i}` }, 1, 2));
    const full = wallet({ days: { '2026-12-13': { g: DAILY_GAME_CAP, c: [] } } });
    const r = earn(games, { wallet: full });
    const paid = r.entries.filter((e) => e.why === 'challenge');
    expect(paid.length).toBeGreaterThanOrEqual(1);
    for (const e of paid)
      expect(e).toMatchObject({ n: EARN.challenge, d: '2026-12-13', game: 'game-ch-2' });
    // Paid already: never again.
    const w = applyEarnings(full, r.entries, 'batch-0001', ISO);
    const again = earnBatch({
      wallet: w,
      progress: r.progress,
      batch: batchOf('batch-0002', quiz({ id: 'game-ch-3' })),
      now: NOW,
      login: 'anicka',
    });
    const repaid = again.entries.filter((e) => e.why === 'challenge').map((e) => e.ch);
    for (const e of paid) expect(repaid).not.toContain(e.ch);
    // Paid under the game's grade.
    for (const e of paid) expect(e.ch).toMatch(/^2:/);
  });

  it('keeps one cap for all grades and pays each grade’s own challenges', () => {
    // Games in grade 1 and grade 2 the same day: the cap counts them together,
    // the gardens and challenges are each grade's.
    const games = [
      ...Array.from({ length: 3 }, (_, i) => quiz({ id: `game-g1-${i}`, grade: '1' }, 1, 2)),
      ...Array.from({ length: 3 }, (_, i) => quiz({ id: `game-g2-${i}`, grade: '2' }, 1, 2)),
    ];
    const r = earn(games, {
      wallet: wallet({ days: { '2026-12-13': { g: DAILY_GAME_CAP - 2, c: [] } } }),
    });
    const lines = gameLines(r);
    expect(lines.map((e) => e.gr)).toEqual(['1', '1', '1', '2', '2', '2']);
    expect(lines.reduce((n, e) => n + e.n, 0)).toBe(2);
    const paid = r.entries.filter((e) => e.why === 'challenge');
    // Each grade's own three, counted from its own games, paid by its last game.
    for (const grade of ['1', '2']) {
      const games = dayGames(r.progress.recent, '2026-12-13', grade);
      expect(games).toHaveLength(3);
      const done = dailyChallenges('2026-12-13', 'anicka', grade)
        .filter((c) => challengeDone(c, games))
        .map((c) => challengeKey(grade, c.id));
      const mine = paid.filter((e) => e.ch?.startsWith(`${grade}:`));
      expect(mine.map((e) => e.ch)).toEqual(done);
      for (const e of mine) expect(e.game).toBe(`game-g${grade}-2`);
    }
    expect(paid.length).toBeGreaterThan(0);
  });
});
