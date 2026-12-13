import { describe, expect, it } from 'vitest';
import { stage } from '../garden/garden.js';
import { parseBatch, type BatchGame, type ResultsBatch } from '../progress/batch.js';
import { emptyHistory, type HistoryFile, type ProgressFile } from '../progress/files.js';
import { applyEarnings, earnBatch } from './earn.js';
import { addLedger, linesOf, rebuildWallet } from './ledger.js';
import { EARN, FEEDER_TERMS, GARDEN, GIFT_PRICES, SEED_PRICE } from './numbers.js';
import { purchase, type PurchaseContext, type PurchaseRequest } from './purchase.js';
import { PURCHASES } from './purchases.js';
import { batchOf, NOW, progress, quiz, wallet } from './test-helpers.js';
import type { WalletFile } from './wallet.js';
import { feederOf, gardenOf, wishesOf, withGarden } from './yard.js';

const STATS = { knownWords: 0, knownFacts: 0, games: 0, stickers: 0 };
const ctx = (over: Partial<PurchaseContext> = {}): PurchaseContext => ({
  now: NOW,
  day: '2026-12-13',
  grade: '2',
  stats: () => STATS,
  ...over,
});
let n = 0;
const req = (kind: string, args: Record<string, unknown>): PurchaseRequest => ({
  id: `buy-${String(++n).padStart(6, '0')}`,
  kind,
  tz: 60,
  grade: '2',
  args,
});
const buy = (w: WalletFile, kind: string, args: Record<string, unknown>, c = ctx()) =>
  purchase(PURCHASES, w, req(kind, args), c);
const bought = (w: WalletFile, kind: string, args: Record<string, unknown>, c = ctx()) => {
  const r = buy(w, kind, args, c);
  if (!r.ok) throw new Error(`${kind}: ${r.reason}`);
  return r.wallet;
};

/** A batch applied as the API applies it (earn, then the wallet), against `p`. */
function play(w: WalletFile, p: ProgressFile, batch: ResultsBatch, now = NOW) {
  const r = earnBatch({ wallet: w, progress: p, batch, now, login: 'anicka' });
  return {
    wallet: applyEarnings(w, r.entries, batch.id, new Date(now).toISOString(), batch.nest),
    progress: r.progress,
    entries: r.entries,
  };
}

let b = 0;
const batch = (games: BatchGame[], changes?: ResultsBatch['changes']): ResultsBatch => ({
  ...batchOf(`batch-y${String(++b).padStart(4, '0')}`, ...games),
  ...(changes ? { changes } : {}),
});
/** A finished garden round: a watering of `total` questions, or a weed's question. */
const round = (variant: 'garden' | 'garden-weed', right: number, total: number) =>
  quiz({ variant }, right, total);

describe('garden purchases (F6b)', () => {
  it('sows a seed in an open plot of the account grade, at its price by kind', () => {
    const w = bought(wallet({ acorns: 12 }), 'seed', { seed: 'apple', plot: 2 });
    expect(w.acorns).toBe(12 - SEED_PRICE.tree);
    expect(gardenOf(w, '2').plots[2]).toEqual({ seed: 'apple', growth: 0, fruit: 0, cared: false });
    expect(gardenOf(w, '1').plots.every((p) => p === null)).toBe(true);
    expect(w.spent?.at(-1)).toMatchObject({ kind: 'seed', gr: '2', n: -SEED_PRICE.tree });
  });

  it('refuses a taken or closed plot, a locked seed, too few acorns; unknown is no request', () => {
    const w = bought(wallet({ acorns: 50 }), 'seed', { seed: 'daisy', plot: 0 });
    expect(buy(w, 'seed', { seed: 'tulip', plot: 0 })).toEqual({ ok: false, reason: 'plot' });
    // Plot 6 opens with 10 album stickers.
    expect(buy(w, 'seed', { seed: 'tulip', plot: 6 })).toEqual({ ok: false, reason: 'plot' });
    const tenStickers = ctx({ stats: () => ({ ...STATS, stickers: 10 }) });
    expect(buy(w, 'seed', { seed: 'tulip', plot: 6 }, tenStickers).ok).toBe(true);
    expect(buy(w, 'seed', { seed: 'cherry', plot: 1 })).toEqual({ ok: false, reason: 'locked' });
    expect(buy(wallet({ acorns: 1 }), 'seed', { seed: 'daisy', plot: 0 })).toEqual({
      ok: false,
      reason: 'short',
      missing: SEED_PRICE.flower - 1,
    });
    for (const args of [
      { seed: 'cactus', plot: 0 },
      { seed: 'daisy', plot: GARDEN.maxPlots },
      { seed: 'daisy', plot: -1 },
      { seed: 'daisy', plot: 1.5 },
      { seed: 'daisy', plot: 0, grade: '1' },
    ])
      expect(buy(w, 'seed', args)).toEqual({ ok: false, reason: 'unknown' });
  });

  it('fills the empty feeder; locked or full food is refused', () => {
    const w = bought(wallet({ acorns: 5 }), 'feeder', { food: 'apple' });
    expect(w.acorns).toBe(5 - FEEDER_TERMS.apple.price);
    expect(feederOf(w).food).toBe('apple');
    expect(buy(w, 'feeder', { food: 'seeds' })).toEqual({ ok: false, reason: 'full' });
    expect(buy(wallet({ acorns: 5 }), 'feeder', { food: 'honey' })).toEqual({
      ok: false,
      reason: 'locked',
    });
    expect(buy(w, 'feeder', { food: 'cake' })).toEqual({ ok: false, reason: 'unknown' });
  });

  it('gives a gift only for the open wish: joy that day and a sticker', () => {
    let w = wallet({ acorns: 10 });
    expect(buy(w, 'gift', { wish: 'ladybird-flower' })).toEqual({ ok: false, reason: 'no-wish' });
    let p = progress();
    for (let i = 0; i < 5; i++) ({ wallet: w, progress: p } = play(w, p, batch([quiz()])));
    expect(wishesOf(w).open?.id).toBe('ladybird-flower');
    expect(buy(w, 'gift', { wish: 'snail-lettuce' })).toEqual({ ok: false, reason: 'no-wish' });
    const given = bought(w, 'gift', { wish: 'ladybird-flower' });
    expect(given.acorns).toBe(w.acorns - GIFT_PRICES['ladybird-flower']);
    expect(wishesOf(given)).toMatchObject({
      open: null,
      fulfilled: ['ladybird-flower'],
      joy: { id: 'ladybird-flower', day: '2026-12-13' },
    });
  });
});

describe('games drive the garden, the feeder and the wishes (tickYard)', () => {
  it('a game rains on its grade’s garden; every 4th brings a weed; never by time', () => {
    let w = bought(wallet({ acorns: 5 }), 'seed', { seed: 'daisy', plot: 0 });
    let p = progress();
    ({ wallet: w, progress: p } = play(w, p, batch([quiz(), quiz()])));
    expect(stage(gardenOf(w, '2').plots[0]!)).toBe('grown');
    ({ wallet: w, progress: p } = play(w, p, batch([quiz(), quiz()])));
    expect(gardenOf(w, '2')).toMatchObject({ games: 4, weeds: 1 });
    // The same batch again changes nothing; a game not finished is no rain.
    const last = batch([quiz({ finished: false, result: undefined })]);
    expect(play(w, p, last).wallet.parts).toEqual(w.parts);
  });

  it('a watering round waters (a drop per question), a weed’s round pulls one; neither rains', () => {
    let w = withGarden(wallet(), '2', { ...gardenOf(wallet(), '2'), weeds: 2 });
    let p = progress();
    ({ wallet: w, progress: p } = play(w, p, batch([round('garden', 2, 3)])));
    expect(gardenOf(w, '2')).toMatchObject({ water: 3, games: 0, weeds: 2 });
    ({ wallet: w, progress: p } = play(w, p, batch([round('garden-weed', 0, 1)])));
    expect(gardenOf(w, '2').weeds).toBe(2);
    w = play(w, p, batch([round('garden-weed', 1, 1)])).wallet;
    expect(gardenOf(w, '2')).toMatchObject({ water: 3, games: 0, weeds: 1 });
  });

  it('a garden round earns like a practice round and counts for the cap and the games', () => {
    const r = play(wallet(), progress(), batch([round('garden', 5, 5)]));
    const line = r.entries.find((e) => e.why === 'game')!;
    // Nothing got better (fresh items): the finished acorn only, as practice.
    expect(line).toMatchObject({ n: EARN.finished, gd: 'water', a: 5, r: 5, gr: '2' });
    expect(r.wallet.games).toBe(1);
    expect(r.wallet.days['2026-12-13'].g).toBe(EARN.finished);
  });

  it('food in the feeder brings its visitor with the next game, on the game’s local day', () => {
    let w = bought(wallet({ acorns: 5 }), 'feeder', { food: 'acorns' });
    w = play(
      w,
      progress(),
      batch([quiz({ tz: -600, started: '2026-12-13T05:00:00.000Z' })]),
    ).wallet;
    expect(feederOf(w)).toMatchObject({
      food: null,
      visitor: { id: 'squirrel', day: '2026-12-12' },
      visited: ['squirrel'],
    });
  });
});

describe('free changes ride with the batch (F6b)', () => {
  it('a batch takes changes strictly, after its games; alone too', () => {
    const now = NOW;
    const move = { kind: 'move-plant', grade: '2', args: { from: 0, to: 3 } };
    expect(parseBatch({ version: 1, id: 'batch-c0001', games: [], changes: [move] }, now)).toEqual({
      version: 1,
      id: 'batch-c0001',
      games: [],
      changes: [move],
    });
    for (const changes of [
      [],
      [{ kind: 'seed', grade: '2', args: { seed: 'daisy', plot: 0 } }],
      [{ kind: 'move-plant', grade: '2', args: { from: 0, to: 0 } }],
      [{ kind: 'harvest', grade: '2', args: { plot: 0 }, extra: 1 }],
      [{ kind: 'give-fruit', grade: '2', args: { fruit: 'plum' } }],
      // The garden's grade: one the app has, always.
      [{ kind: 'move-plant', args: { from: 0, to: 3 } }],
      [{ kind: 'move-plant', grade: '7', args: { from: 0, to: 3 } }],
      Array.from({ length: 51 }, () => move),
    ])
      expect(parseBatch({ version: 1, id: 'batch-c0001', games: [], changes }, now)).toBeNull();
  });

  it('move, harvest, give fruit and pull out, in order; a change that no longer fits does nothing', () => {
    let w = bought(wallet({ acorns: 20 }), 'seed', { seed: 'apple', plot: 0 });
    w = withGarden(w, '2', {
      ...gardenOf(w, '2'),
      plots: [
        { seed: 'apple', growth: 8, fruit: 2, cared: true },
        ...gardenOf(w, '2').plots.slice(1),
      ],
    });
    const r = play(
      w,
      progress(),
      batch(
        [],
        [
          { kind: 'move-plant', grade: '2', args: { from: 0, to: 4 } },
          { kind: 'harvest', grade: '2', args: { plot: 4 } },
          { kind: 'give-fruit', grade: '2', args: { fruit: 'apple' } },
          { kind: 'harvest', grade: '2', args: { plot: 4 } },
          { kind: 'remove-plant', grade: '2', args: { plot: 0 } },
        ],
      ),
    );
    const g = gardenOf(r.wallet, '2');
    expect(g.plots[0]).toBeNull();
    expect(g.plots[4]).toMatchObject({ seed: 'apple', fruit: 0, cared: false });
    expect(g.basket).toEqual({ apple: 2 });
    expect(r.wallet.acorns).toBe(w.acorns);
    expect(r.entries.map((e) => [e.why, e.i, e.n])).toEqual([
      ['change', 0, 0],
      ['change', 1, 0],
      ['change', 2, 0],
      ['change', 3, 0],
      ['change', 4, 0],
    ]);
  });
});

describe('user:rebuild makes the garden, feeder and wishes again from the ledger', () => {
  it('replays games, garden rounds, purchases and free changes as the API applied them', () => {
    let w = wallet({ acorns: 0 });
    let p = progress();
    let h: HistoryFile = emptyHistory('2026-12-13');
    let t = NOW;
    const apply = (games: BatchGame[], changes?: ResultsBatch['changes']) => {
      t += 60_000;
      const one = batch(games, changes);
      const r = earnBatch({
        wallet: w,
        progress: p,
        batch: one,
        now: t,
        login: 'anicka',
      });
      p = r.progress;
      h = addLedger(h, r.entries);
      w = applyEarnings(w, linesOf([h], one.id), one.id, new Date(t).toISOString(), one.nest);
    };
    const shop = (kind: string, args: Record<string, unknown>) => {
      t += 60_000;
      const r = purchase(PURCHASES, w, req(kind, args), ctx({ now: t }));
      if (!r.ok || !r.entry) throw new Error(kind);
      w = r.wallet;
      h = addLedger(h, [r.entry]);
    };
    for (let i = 0; i < 10; i++) apply([quiz({}, 2, 2)]);
    shop('seed', { seed: 'apple', plot: 1 });
    shop('seed', { seed: 'daisy', plot: 0 });
    shop('feeder', { food: 'seeds' });
    apply([round('garden', 3, 5), quiz({}, 2, 2)]);
    apply([], [{ kind: 'move-plant', grade: '2', args: { from: 1, to: 5 } }]);
    apply([round('garden', 5, 5)]);
    shop('gift', { wish: 'ladybird-flower' });
    apply([], [{ kind: 'remove-plant', grade: '2', args: { plot: 0 } }]);
    for (let i = 0; i < 9; i++) apply([quiz({}, 1, 2)]);

    const rebuilt = rebuildWallet([h], w.updated);
    expect(rebuilt.acorns).toBe(w.acorns);
    expect(rebuilt.parts).toEqual(w.parts);
    // And there is something in it to rebuild.
    expect(gardenOf(rebuilt, '2').plots[5]).toMatchObject({ seed: 'apple' });
    expect(gardenOf(rebuilt, '2').plots[0]).toBeNull();
    expect(gardenOf(rebuilt, '2').weeds).toBeGreaterThan(0);
    expect(feederOf(rebuilt).visited).toEqual(['sparrow']);
    expect(wishesOf(rebuilt).fulfilled).toEqual(['ladybird-flower']);
  });
});
