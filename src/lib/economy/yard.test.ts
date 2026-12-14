import { weedVariant } from '../garden/practice.js';
import { describe, expect, it } from 'vitest';
import {
  addColumn,
  emptyGarden,
  openArea,
  openAreas,
  stage,
  type GardenState,
} from '../garden/garden.js';
import { parseBatch, type BatchGame, type ResultsBatch } from '../progress/batch.js';
import {
  emptyHistory,
  type HistoryFile,
  type ItemProgress,
  type ProgressFile,
} from '../progress/files.js';
import { dayGames } from './challenges.js';
import { applyEarnings, earnBatch } from './earn.js';
import { addLedger, linesOf, rebuildWallet } from './ledger.js';
import {
  AREA_TERMS,
  COLUMN_TERMS,
  TAME_VISITS,
  EARN,
  GARDEN,
  SEED_PRICE,
  THING_TERMS,
} from './numbers.js';
import { purchase, type PurchaseContext, type PurchaseRequest } from './purchase.js';
import { PURCHASES } from './purchases.js';
import { batchOf, NOW, progress, quiz, wallet } from './test-helpers.js';
import { fill, isFriend, type AnimalId } from '../nest/animals.js';
import { emptyWishes, WISHES as WISH_LIST } from '../nest/wishes.js';
import { THING_IDS, type ThingId } from '../world/things.js';
import { withPart, type WalletFile } from './wallet.js';
import {
  ANIMALS_PART,
  animalsOf,
  gardenOf,
  THINGS_PART,
  thingsOf,
  WISHES as WISHES_PART,
  wishesOf,
  withGarden,
} from './yard.js';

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
const round = (variant: string, right: number, total: number) => quiz({ variant }, right, total);

/** A wallet with the meadow (grade 2's area) open with `columns` columns. */
const withMeadow = (w: WalletFile, columns = 1): WalletFile => {
  let g = openArea(gardenOf(w), 'meadow');
  for (let c = 1; c < columns; c++) g = addColumn(g, 'meadow');
  return withGarden(w, g);
};
const meadow = (w: WalletFile) => gardenOf(w).areas.meadow!;
const ALBUM = { stickers: 0, pages: 0 };
const inBrowser = (album = ALBUM) => ctx({ album: () => album });

/** The wallet with these animals tamed (friends). */
const friends = (w: WalletFile, ...ids: AnimalId[]): WalletFile => {
  const a = animalsOf(w);
  return withPart(w, ANIMALS_PART, {
    ...a,
    visits: { ...a.visits, ...Object.fromEntries(ids.map((id) => [id, TAME_VISITS])) },
  });
};

/** The wallet with these things of the world built (every one by default). */
const built = (w: WalletFile, ...ids: ThingId[]): WalletFile =>
  withPart(w, THINGS_PART, { version: 1, built: ids.length ? ids : [...THING_IDS], honey: 0 });

describe('garden purchases (Garden v2)', () => {
  it('sows a seed of the area in an open place that fits, at its price by kind', () => {
    const w = bought(withMeadow(wallet({ acorns: 12 }), 2), 'seed', {
      seed: 'oak',
      area: 'meadow',
      col: 0,
      row: 0,
    });
    expect(w.acorns).toBe(12 - SEED_PRICE.tree);
    expect(meadow(w).plants).toEqual([
      { seed: 'oak', col: 0, row: 0, growth: 0, produce: 0, cared: false },
    ]);
    expect(w.spent?.at(-1)).toMatchObject({ kind: 'seed', gr: '2', n: -SEED_PRICE.tree });
  });

  it('refuses a closed area, another area’s seed, a place it does not fit, too few acorns', () => {
    const w = bought(withMeadow(wallet({ acorns: 50 })), 'seed', {
      seed: 'oats',
      area: 'meadow',
      col: 0,
      row: 0,
    });
    const at = (seed: string, col = 0, row = 1, area = 'meadow') => ({ seed, area, col, row });
    expect(buy(w, 'seed', at('sunflower', 0, 0))).toEqual({ ok: false, reason: 'plot' });
    // A bush needs the whole column, a tree 2 × 2: one column has neither free.
    expect(buy(w, 'seed', at('hazel', 0, 0))).toEqual({ ok: false, reason: 'plot' });
    expect(buy(withMeadow(wallet({ acorns: 50 })), 'seed', at('oak', 0, 0))).toEqual({
      ok: false,
      reason: 'plot',
    });
    expect(buy(w, 'seed', at('lettuce'))).toEqual({ ok: false, reason: 'area' });
    expect(buy(w, 'seed', at('lettuce', 0, 0, 'flowerbed'))).toEqual({
      ok: false,
      reason: 'locked',
    });
    expect(buy(withMeadow(wallet({ acorns: 1 })), 'seed', at('oats'))).toEqual({
      ok: false,
      reason: 'short',
      missing: SEED_PRICE.flower - 1,
    });
    for (const args of [
      at('cactus'),
      at('oats', GARDEN.maxColumns),
      at('oats', -1),
      at('oats', 0, 2),
      at('oats', 0.5),
      { ...at('oats'), grade: '1' },
    ])
      expect(buy(w, 'seed', args)).toEqual({ ok: false, reason: 'unknown' });
  });

  it('opens columns in order up to 6 at their prices; the album opens each in the browser', () => {
    let w = withMeadow(wallet({ acorns: 200 }));
    // The browser knows the album: no sticker of grade 2 yet, the 2nd column waits.
    expect(buy(w, 'column', { area: 'meadow' }, inBrowser())).toEqual({
      ok: false,
      reason: 'locked',
    });
    const first = bought(w, 'column', { area: 'meadow' }, inBrowser({ stickers: 1, pages: 0 }));
    expect(first.acorns).toBe(200 - COLUMN_TERMS[2].price);
    expect(buy(first, 'column', { area: 'meadow' }, inBrowser({ stickers: 9, pages: 0 }))).toEqual({
      ok: false,
      reason: 'locked',
    });
    // The API has no content: it checks order, price and what is open.
    for (let c = 2; c <= GARDEN.maxColumns; c++) w = bought(w, 'column', { area: 'meadow' });
    expect(meadow(w).columns).toBe(GARDEN.maxColumns);
    const paid = [2, 3, 4, 5, 6].reduce((sum, c) => sum + COLUMN_TERMS[c].price, 0);
    expect(w.acorns).toBe(200 - paid);
    expect(buy(w, 'column', { area: 'meadow' })).toEqual({ ok: false, reason: 'full' });
    expect(buy(w, 'column', { area: 'lake' })).toEqual({ ok: false, reason: 'unknown' });
  });

  it('widens the first area by the album of the grade it is bought in, another area by its own grade’s', () => {
    const w = withGarden(
      wallet({ acorns: 50 }),
      openArea(gardenOf(withMeadow(wallet())), 'flowerbed'),
    );
    // Grade 2 has a sticker, grade 1 none.
    const byGrade = (grade: string) => ({ stickers: grade === '2' ? 1 : 0, pages: 0 });
    const from = (grade: string) => ctx({ grade, album: byGrade });
    // Záhonek on a grade 2 page counts grade 2's album; on a grade 1 page grade 1's.
    expect(buy(w, 'column', { area: 'flowerbed' }, from('2')).ok).toBe(true);
    expect(buy(w, 'column', { area: 'flowerbed' }, from('1'))).toEqual({
      ok: false,
      reason: 'locked',
    });
    // Louka counts grade 2's album on any page.
    expect(buy(w, 'column', { area: 'meadow' }, from('1')).ok).toBe(true);
  });

  it('opens a further area for 20 once a page of its grade is complete; the first comes with a game', () => {
    const none = wallet({ acorns: 50 });
    expect(buy(none, 'area', { area: 'meadow' })).toEqual({ ok: false, reason: 'locked' });
    const w = withMeadow(none);
    expect(buy(w, 'area', { area: 'meadow' })).toEqual({ ok: false, reason: 'owned' });
    expect(buy(w, 'area', { area: 'flowerbed' }, inBrowser({ stickers: 30, pages: 0 }))).toEqual({
      ok: false,
      reason: 'locked',
    });
    const both = bought(w, 'area', { area: 'flowerbed' }, inBrowser({ stickers: 8, pages: 1 }));
    expect(both.acorns).toBe(50 - AREA_TERMS.price);
    expect(gardenOf(both).areas.flowerbed).toEqual({ columns: 1, plants: [] });
    expect(openAreas(gardenOf(both))).toEqual(['flowerbed', 'meadow']);
  });

  it('sells no food, no gift (owner, 2026-12-14: food is only grown, given from the basket)', () => {
    const w = built(wallet({ acorns: 50 }), 'bowl');
    expect(buy(w, 'feeder', { food: 'apple' })).toEqual({ ok: false, reason: 'unknown' });
    expect(buy(w, 'gift', { wish: 'hedgehog-apple' })).toEqual({ ok: false, reason: 'unknown' });
    expect(buy(w, 'food', { item: 'food-apple' })).toEqual({ ok: false, reason: 'unknown' });
  });

  it('fulfils only the open wish, from the basket: joy that day and a sticker', () => {
    let w = friends(wallet({ acorns: 10 }), 'ladybird');
    w = withGarden(w, { ...gardenOf(w), basket: { strawberry: 2 } });
    let p = progress();
    const gift = (wish: string) => batch([], [{ kind: 'basket-gift', grade: '2', args: { wish } }]);
    // No wish open yet: nothing taken.
    ({ wallet: w, progress: p } = play(w, p, gift('ladybird-strawberry')));
    expect(gardenOf(w).basket).toEqual({ strawberry: 2 });
    for (let i = 0; i < 5; i++) ({ wallet: w, progress: p } = play(w, p, batch([quiz()])));
    expect(wishesOf(w).open?.id).toBe('ladybird-strawberry');
    const given = play(w, p, gift('ladybird-strawberry')).wallet;
    expect(given.acorns).toBe(w.acorns);
    expect(gardenOf(given).basket).toEqual({ strawberry: 1 });
    expect(wishesOf(given)).toMatchObject({
      open: null,
      fulfilled: ['ladybird-strawberry'],
      joy: { id: 'ladybird-strawberry', day: '2026-12-13' },
    });
  });
});

describe('only friends wish (owner: tamed, never bought)', () => {
  it('no friend: games count, no wish; the first friend wishes with the next game', () => {
    let w = wallet({ acorns: 10 });
    let p = progress();
    for (let i = 0; i < 6; i++) ({ wallet: w, progress: p } = play(w, p, batch([quiz()])));
    expect(wishesOf(w)).toMatchObject({ open: null, games: 6 });
    w = friends(w, 'mouse');
    ({ wallet: w } = play(w, p, batch([quiz()])));
    expect(wishesOf(w).open?.id).toBe('mouse-grain');
  });

  it('an animal fed three times from the basket becomes a friend, then wishes', () => {
    let w = built(wallet({ acorns: 20 }), 'nut-bowl');
    w = withGarden(w, { ...gardenOf(w), basket: { hazelnut: TAME_VISITS } });
    let p = progress();
    for (let i = 0; i < TAME_VISITS; i++) {
      expect(isFriend(animalsOf(w), 'squirrel')).toBe(false);
      const feed = {
        kind: 'basket-food',
        grade: '2',
        args: { produce: 'hazelnut', to: 'nut-bowl' },
      };
      ({ wallet: w, progress: p } = play(w, p, batch([], [feed])));
      ({ wallet: w, progress: p } = play(w, p, batch([quiz()])));
      expect(animalsOf(w).visits.squirrel).toBe(i + 1);
    }
    expect(isFriend(animalsOf(w), 'squirrel')).toBe(true);
    for (let i = 0; i < 2; i++) ({ wallet: w, progress: p } = play(w, p, batch([quiz()])));
    expect(wishesOf(w).open?.id).toBe('squirrel-nut');
  });
});

describe('games drive the garden, the feeder and the wishes (tickYard)', () => {
  it('the first game opens Záhonek free in any grade; the sun shines on every area after each game; every 4th a weed', () => {
    let w = wallet({ acorns: 5 });
    let p = progress();
    // A game of grade 2: Záhonek (grade 1's area) opens, never Louka first (owner, 2026-12-14).
    ({ wallet: w, progress: p } = play(w, p, batch([quiz()])));
    expect(gardenOf(w).areas).toEqual({ flowerbed: { columns: 1, plants: [] } });
    // A later game of another grade opens nothing more (further areas are bought).
    ({ wallet: w, progress: p } = play(w, p, batch([quiz({ grade: '1' })])));
    expect(openAreas(gardenOf(w))).toEqual(['flowerbed']);
    w = bought(w, 'seed', { seed: 'lettuce', area: 'flowerbed', col: 0, row: 0 });
    ({ wallet: w, progress: p } = play(w, p, batch([quiz(), quiz()])));
    expect(stage(gardenOf(w).areas.flowerbed!.plants[0])).toBe('grown');
    // The 4th game's weed comes up at the lettuce (owner, 2026-12-14: at plants first).
    expect(gardenOf(w)).toMatchObject({
      games: 4,
      weeds: [{ area: 'flowerbed', col: 0, row: 0, at: 4 }],
    });
    // The same batch again changes nothing; a game not finished brings no sunshine.
    const last = batch([quiz({ finished: false, result: undefined })]);
    expect(play(w, p, last).wallet.parts).toEqual(w.parts);
  });

  it('a watering round fills the can (a drop per right answer), a weed’s round pulls its weed; neither is sunshine', () => {
    const one = { area: 'flowerbed', col: 0, row: 0, at: 4 };
    const two = { area: 'flowerbed', col: 0, row: 1, at: 8 };
    let w = withGarden(wallet(), {
      ...openArea(emptyGarden(), 'flowerbed'),
      weeds: [one, two],
    });
    let p = progress();
    ({ wallet: w, progress: p } = play(w, p, batch([round('garden', 2, 3)])));
    expect(gardenOf(w)).toMatchObject({ water: 2, games: 0, weeds: [one, two] });
    ({ wallet: w, progress: p } = play(w, p, batch([round('garden-weed-flowerbed-0-1', 0, 1)])));
    expect(gardenOf(w).weeds).toEqual([one, two]);
    const pulled = play(w, p, batch([round('garden-weed-flowerbed-0-1', 1, 1)]));
    expect(pulled.entries[0]).toMatchObject({ gd: 'weed', w: 'flowerbed-0-1', a: 1, r: 1 });
    expect(gardenOf(pulled.wallet)).toMatchObject({ water: 2, games: 0, weeds: [one] });
    // A weed that is not up: nothing; the other stays in its cell.
    w = play(
      pulled.wallet,
      pulled.progress,
      batch([round('garden-weed-flowerbed-1-1', 1, 1)]),
    ).wallet;
    expect(gardenOf(w).weeds).toEqual([one]);
  });

  it('a garden round earns like a practice round and counts for the cap and the games', () => {
    const r = play(wallet(), progress(), batch([round('garden', 5, 5)]));
    const line = r.entries.find((e) => e.why === 'game')!;
    // Nothing got better (fresh items): the finished acorn only, as practice.
    expect(line).toMatchObject({ n: EARN.finished, gd: 'water', a: 5, r: 5, gr: '2' });
    expect(r.wallet.games).toBe(1);
    expect(r.wallet.days['2026-12-13'].g).toBe(EARN.finished);
  });

  it('a mixed watering round: one game per subject, earning and counting once, all watering', () => {
    const items: Record<string, ItemProgress> = {
      'math:7+8': { l: 1, r: 0, w: 2, t: '2026-12-12T10:00:00.000Z' },
    };
    const part = (game: BatchGame['game'], answers: BatchGame['answers']) =>
      quiz({
        game,
        variant: 'garden',
        round: 'round-0001',
        answers,
        result: {
          correct: answers.filter((a) => a.right).length,
          total: answers.length,
          mode: 'score',
        },
      });
    const at = '2026-12-13T09:50:00.000Z';
    const games = [
      // The fact got better in the first part: the round is a good one.
      part('math:problems', [
        { item: 'math:7+8', right: true, at },
        { item: 'math:2+3', right: true, at },
      ]),
      part('english:quiz', [
        { item: 'en:cat:cs-en', right: true, at },
        { item: 'en:dog:cs-en', right: false, at },
      ]),
      part('world:clock', [{ item: 'clock:analog:to-clock:half', right: true, at }]),
    ];
    const w0 = withGarden(wallet(), { ...emptyGarden(), water: 1 });
    const r = play(w0, progress({ items }), batch(games));
    const lines = r.entries.filter((e) => e.why === 'game');
    // The last part earns for the round (good: something got better); the others are parts.
    expect(lines.map((e) => [e.n, e.pt, e.a])).toEqual([
      [0, 1, 2],
      [0, 1, 2],
      [EARN.finished + EARN.good, undefined, 1],
    ]);
    // Every right answer a drop (1 + 4 right: a full can); the wallet and the wishes count one game.
    expect(gardenOf(r.wallet).water).toBe(GARDEN.canSize);
    expect(r.wallet.games).toBe(1);
    expect(wishesOf(r.wallet).games).toBe(1);
    // And the spells' games of the day (`f`) once.
    expect(Object.values(r.wallet.days).map((d) => d.f)).toEqual([1]);
    // The challenges count it once too (its right answers together).
    expect(dayGames(r.progress.recent, '2026-12-13', '2')).toEqual([
      { g: 'math:problems', r: 4, s: expect.any(Number) },
    ]);
  });

  it('food at a place brings its animal with the next game, on the game’s local day', () => {
    let w = built(wallet({ acorns: 5 }), 'nut-bowl');
    w = withPart(w, ANIMALS_PART, fill(fill(animalsOf(w), 'nuts'), 'grain'));
    w = play(
      w,
      progress(),
      batch([quiz({ tz: -600, started: '2026-12-13T05:00:00.000Z' })]),
    ).wallet;
    expect(animalsOf(w)).toMatchObject({
      food: {},
      visits: { squirrel: 1, sparrow: 1 },
      today: { day: '2026-12-12', ids: ['sparrow', 'squirrel'] },
    });
  });

  it('a garden animal comes by itself when its sign holds, once a local day', () => {
    let w = withMeadow(wallet(), 2);
    const g = gardenOf(w);
    g.areas.meadow!.plants.push({
      seed: 'oats',
      col: 0,
      row: 0,
      growth: 0,
      produce: 0,
      cared: false,
    });
    w = withGarden(w, g);
    let p = progress();
    ({ wallet: w, progress: p } = play(w, p, batch([quiz()])));
    expect(animalsOf(w).visits).toEqual({ snail: 1 });
    ({ wallet: w } = play(w, p, batch([quiz()])));
    // The oats bloomed (two suns): the butterfly; the snail came today already.
    expect(animalsOf(w).visits).toEqual({ snail: 1, butterfly: 1 });
  });
});

describe('free changes ride with the batch (F6b, Garden v2)', () => {
  const cell = { area: 'meadow', col: 0, row: 0 };
  it('a batch takes changes strictly, after its games; alone too', () => {
    const now = NOW;
    const move = { kind: 'move-plant', grade: '2', args: { ...cell, toCol: 1, toRow: 0 } };
    expect(parseBatch({ version: 1, id: 'batch-c0001', games: [], changes: [move] }, now)).toEqual({
      version: 1,
      id: 'batch-c0001',
      games: [],
      changes: [move],
    });
    for (const changes of [
      [],
      [{ kind: 'seed', grade: '2', args: { seed: 'oats', ...cell } }],
      [{ kind: 'move-plant', grade: '2', args: { ...cell, toCol: 1 } }],
      [{ kind: 'harvest', grade: '2', args: { ...cell, row: 2 } }],
      [{ kind: 'harvest', grade: '2', args: cell, extra: 1 }],
      [{ kind: 'basket-food', grade: '2', args: { produce: 'Plum!', to: 'owl' } }],
      [{ kind: 'basket-gift', grade: '2', args: { wish: 'snail-cake' } }],
      [{ kind: 'basket-food', grade: '2', args: { produce: 'cake', to: 'bowl' } }],
      // The page's grade: one the app has, always.
      [{ kind: 'move-plant', args: move.args }],
      [{ kind: 'move-plant', grade: '7', args: move.args }],
      Array.from({ length: 51 }, () => move),
    ])
      expect(parseBatch({ version: 1, id: 'batch-c0001', games: [], changes }, now)).toBeNull();
  });

  it('move, harvest, give, pull out, in order; a change that no longer fits does nothing', () => {
    let w = withMeadow(wallet({ acorns: 20 }), 3);
    const g: GardenState = gardenOf(w);
    g.areas.meadow!.plants.push(
      { seed: 'hazel', col: 0, row: 0, growth: 4, produce: 2, cared: true },
      { seed: 'sunflower', col: 1, row: 1, growth: 2, produce: 1, cared: false },
    );
    w = withGarden(w, g);
    const c = (kind: string, args: Record<string, unknown>) => ({ kind, grade: '2', args });
    const r = play(
      w,
      progress(),
      batch(
        [],
        [
          c('move-plant', { area: 'meadow', col: 0, row: 1, toCol: 2, toRow: 0 }),
          c('harvest', { area: 'meadow', col: 2, row: 1 }),
          c('basket-food', { produce: 'hazelnut', to: 'owl' }),
          c('harvest', { area: 'meadow', col: 2, row: 0 }),
          c('remove-plant', { area: 'meadow', col: 1, row: 1 }),
          // A tree no longer fits where the hazel went: nothing.
          c('move-plant', { area: 'meadow', col: 2, row: 0, toCol: 2, toRow: 1 }),
        ],
      ),
    );
    const area = meadow(r.wallet);
    expect(area.plants).toEqual([
      { seed: 'hazel', col: 2, row: 0, growth: 4, produce: 0, cared: false },
    ]);
    expect(gardenOf(r.wallet).basket).toEqual({ hazelnut: 1 });
    expect(r.wallet.acorns).toBe(w.acorns);
    expect(r.entries.map((e) => [e.why, e.i, e.n])).toEqual(
      [0, 1, 2, 3, 4, 5].map((i) => ['change', i, 0]),
    );
  });

  it('a produce wish from the basket (no acorns), a feeding place from the basket', () => {
    let w = friends(withMeadow(wallet({ acorns: 0 })), 'snail');
    w = withGarden(w, { ...gardenOf(w), basket: { carrot: 2, currant: 1, honey: 1 } });
    w = withPart(w, WISHES_PART, {
      ...emptyWishes(),
      made: 2,
      open: { id: 'snail-carrot', day: '2026-12-12' },
    });
    const c = (kind: string, args: Record<string, unknown>) => ({ kind, grade: '2', args });
    const r = play(
      w,
      progress(),
      batch(
        [],
        [
          c('basket-gift', { wish: 'snail-carrot' }),
          // No open wish any more: nothing.
          c('basket-gift', { wish: 'snail-carrot' }),
          c('basket-food', { produce: 'currant', to: 'bird-feeder' }),
          // The bird feeder is full: nothing.
          c('basket-food', { produce: 'sunflower-seeds', to: 'bird-feeder' }),
          // The krmelec and the bowl are not built: nothing.
          c('basket-food', { produce: 'carrot', to: 'krmelec' }),
          c('basket-food', { produce: 'honey', to: 'bowl' }),
        ],
      ),
    );
    expect(gardenOf(r.wallet).basket).toEqual({ carrot: 1, honey: 1 });
    expect(animalsOf(r.wallet).food).toEqual({ 'bird-feeder': 'berries' });
    w = built(w, 'krmelec', 'bowl');
    const again = play(
      w,
      progress(),
      batch(
        [],
        [
          c('basket-gift', { wish: 'snail-carrot' }),
          c('basket-food', { produce: 'currant', to: 'bird-feeder' }),
          c('basket-food', { produce: 'carrot', to: 'krmelec' }),
          c('basket-food', { produce: 'honey', to: 'bowl' }),
        ],
      ),
    );
    expect(gardenOf(again.wallet).basket).toEqual({});
    expect(wishesOf(r.wallet)).toMatchObject({
      open: null,
      fulfilled: ['snail-carrot'],
      joy: { id: 'snail-carrot' },
    });
    expect(animalsOf(again.wallet).food).toEqual({
      'bird-feeder': 'berries',
      krmelec: 'carrot',
      bowl: 'honey',
    });
    expect(again.wallet.acorns).toBe(0);
    // Every wish is food a friend gets from the basket only (owner, 2026-12-14).
    for (const wish of WISH_LIST) expect(wish.gift.produce.length, wish.id).toBeGreaterThan(0);
  });

  it('the basket holds at most 10 of a kind; the rest stays on the plant', () => {
    let w = withMeadow(wallet(), 2);
    const g = gardenOf(w);
    g.basket = { hazelnut: GARDEN.basketMax - 1 };
    g.areas.meadow!.plants.push({
      seed: 'hazel',
      col: 0,
      row: 0,
      growth: 4,
      produce: 3,
      cared: false,
    });
    w = withGarden(w, g);
    const once = play(w, progress(), batch([], [{ kind: 'harvest', grade: '2', args: cell }]));
    expect(gardenOf(once.wallet).basket.hazelnut).toBe(GARDEN.basketMax);
    expect(meadow(once.wallet).plants[0].produce).toBe(2);
    expect(buy(once.wallet, 'seed', { seed: 'oats', area: 'meadow', col: 1, row: 0 }).ok).toBe(
      false,
    );
  });
});

describe('user:rebuild makes the garden, the animals and the wishes again from the ledger', () => {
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
      const day = new Date(t).toISOString().slice(0, 10);
      const r = purchase(PURCHASES, w, req(kind, args), ctx({ now: t, day }));
      if (!r.ok || !r.entry) throw new Error(`${kind}: ${JSON.stringify(r)} ${w.acorns}`);
      w = r.wallet;
      h = addLedger(h, [r.entry]);
    };
    const at = (area: string, col: number, row: number) => ({ area, col, row });
    const change = (kind: string, args: Record<string, unknown>) => ({ kind, grade: '2', args });
    /** Every weed up pulled, a weed's question each (owner, 2026-12-14: weeds block). */
    const weedOut = (started = '2026-12-13T09:50:00.000Z') => {
      for (const weed of gardenOf(w).weeds)
        apply([quiz({ variant: weedVariant(weed), started }, 1, 1)]);
      expect(gardenOf(w).weeds).toEqual([]);
    };
    // The first game opens Záhonek (grade 2's games, owner 2026-12-14).
    for (let i = 0; i < 10; i++) apply([quiz({}, 2, 2)]);
    weedOut();
    shop('column', { area: 'flowerbed' });
    shop('seed', { seed: 'currant', ...at('flowerbed', 1, 0) });
    shop('seed', { seed: 'carrot', ...at('flowerbed', 0, 0) });
    apply([round('garden', 3, 5), quiz({}, 2, 2)]);
    apply([], [change('move-plant', { ...at('flowerbed', 0, 0), toCol: 0, toRow: 1 })]);
    // The carrot onto a cell of the currant (the currant makes room), then the currant back (a swap).
    apply(
      [],
      [
        change('move-plant', { ...at('flowerbed', 0, 1), toCol: 1, toRow: 1 }),
        change('move-plant', { ...at('flowerbed', 0, 0), toCol: 1, toRow: 0 }),
      ],
    );
    expect(gardenOf(w).areas.flowerbed!.plants).toMatchObject([
      { seed: 'currant', col: 1, row: 0 },
      { seed: 'carrot', col: 0, row: 1 },
    ]);
    apply([round('garden', 5, 5)]);
    shop('seed', { seed: 'lettuce', ...at('flowerbed', 0, 0) });
    // The next day: more games, the meadow bought, the carrot picked, the currant out.
    t += 86_400_000;
    for (let i = 0; i < 12; i++) {
      apply([quiz({ started: '2026-12-14T09:50:00.000Z' }, 2, 2)]);
      weedOut('2026-12-14T09:50:00.000Z');
    }
    shop('area', { area: 'meadow' });
    t += 86_400_000;
    for (let i = 0; i < 4; i++) {
      apply([quiz({ started: '2026-12-15T09:50:00.000Z' }, 2, 2)]);
      weedOut('2026-12-15T09:50:00.000Z');
    }
    // The jay tamed with the currant's berries from the basket (three feeds), so a wish can
    // come (only friends wish); food is only grown (owner, 2026-12-14).
    const currant = at('flowerbed', 1, 0);
    for (let i = 0; i < TAME_VISITS; i++) {
      weedOut('2026-12-15T10:40:00.000Z');
      apply(
        [],
        [
          change('harvest', currant),
          change('basket-food', { produce: 'currant', to: 'bird-feeder' }),
        ],
      );
      apply([quiz({ started: '2026-12-15T10:50:00.000Z' }, 2, 2)]);
    }
    for (let i = 0; i < 5; i++) apply([quiz({ started: '2026-12-16T10:50:00.000Z' }, 2, 2)]);
    // The snail (a garden animal, a friend by now) wished first: the lettuce from the basket.
    expect(wishesOf(w).open?.id).toBe('snail-lettuce');
    const lettuce = at('flowerbed', 0, 0);
    weedOut('2026-12-16T10:50:00.000Z');
    apply([], [change('harvest', lettuce), change('basket-gift', { wish: 'snail-lettuce' })]);
    // Two more days of games, then the beehive by the meadow: its honey comes with the games after.
    for (const day of ['2026-12-17', '2026-12-18']) {
      t += 86_400_000;
      for (let i = 0; i < 8; i++) apply([quiz({ started: `${day}T09:50:00.000Z` }, 2, 2)]);
    }
    shop('build', { thing: 'beehive' });
    for (let i = 0; i < 4; i++) apply([quiz({ started: '2026-12-18T10:50:00.000Z' }, 2, 2)]);
    apply([], [change('collect-honey', {})]);
    expect(thingsOf(w).honey).toBe(0);
    weedOut('2026-12-18T10:50:00.000Z');
    apply([], [change('harvest', at('flowerbed', 0, 1))]);
    // The last games bring a weed again.
    for (let i = 0; i < 4; i++) apply([quiz({ started: '2026-12-18T11:50:00.000Z' }, 2, 2)]);
    apply([], [change('remove-plant', at('flowerbed', 1, 0))]);

    const rebuilt = rebuildWallet([h], w.updated);
    expect(rebuilt.acorns).toBe(w.acorns);
    expect(rebuilt.parts).toEqual(w.parts);
    // And there is something in it to rebuild.
    const rebuiltBed = gardenOf(rebuilt).areas.flowerbed!;
    expect(rebuiltBed.columns).toBe(2);
    // The carrot picked whole (a one-cell plant), the currant pulled out.
    expect(rebuiltBed.plants).toEqual([]);
    expect(gardenOf(rebuilt).areas.meadow).toEqual({ columns: 1, plants: [] });
    expect(gardenOf(rebuilt).basket.carrot).toBeGreaterThan(0);
    expect(gardenOf(rebuilt).weeds.length).toBeGreaterThan(0);
    expect(animalsOf(rebuilt).visits.jay).toBe(TAME_VISITS);
    expect(wishesOf(rebuilt).fulfilled).toHaveLength(1);
    expect(thingsOf(rebuilt).built).toEqual(['beehive']);
    expect(gardenOf(rebuilt).basket.honey).toBeGreaterThan(0);
  });
});

describe('the things of the world (owner, 2026-12-14: built for acorns)', () => {
  it('builds a thing once, at its price, after its unlock; the beehive once Louka is open', () => {
    const w = wallet({ acorns: 40 });
    expect(buy(w, 'build', { thing: 'bird-feeder' })).toEqual({ ok: false, reason: 'unknown' });
    const bowl = bought(w, 'build', { thing: 'nut-bowl' });
    expect(bowl.acorns).toBe(40 - THING_TERMS['nut-bowl'].price);
    expect(thingsOf(bowl).built).toEqual(['nut-bowl']);
    expect(buy(bowl, 'build', { thing: 'nut-bowl' })).toEqual({ ok: false, reason: 'owned' });
    expect(buy(w, 'build', { thing: 'krmelec' })).toEqual({ ok: false, reason: 'locked' });
    const played = ctx({ stats: () => ({ ...STATS, games: 10 }) });
    expect(bought(w, 'build', { thing: 'krmelec' }, played).acorns).toBe(
      40 - THING_TERMS.krmelec.price,
    );
    expect(buy(w, 'build', { thing: 'beehive' })).toEqual({ ok: false, reason: 'locked' });
    expect(thingsOf(bought(withMeadow(w), 'build', { thing: 'beehive' })).built).toEqual([
      'beehive',
    ]);
  });

  it('with the beehive, Louka bears every 3rd game, Záhonek every 5th; its honey waits in the hive', () => {
    const tree = (seed: string) => ({ seed, col: 0, row: 0, growth: 8, produce: 0, cared: false });
    const plain = withMeadow(withGarden(wallet(), openArea(emptyGarden(), 'flowerbed')), 2);
    const g = gardenOf(plain);
    g.areas.meadow!.plants.push(tree('hazel'));
    g.areas.flowerbed!.plants.push({ ...tree('currant'), growth: 4 });
    const start = withGarden(plain, g);
    // Weeds pulled at once (they would block a plant: owner, 2026-12-14).
    const games = (w: WalletFile, count: number, from = progress()) => {
      let p = from;
      for (let i = 0; i < count; i++) {
        ({ wallet: w, progress: p } = play(w, p, batch([quiz()])));
        w = withGarden(w, { ...gardenOf(w), weeds: [] });
      }
      return w;
    };
    const without = games(start, 6);
    expect(gardenOf(without).areas.meadow!.plants[0].produce).toBe(1);
    expect(gardenOf(without).areas.flowerbed!.plants[0].produce).toBe(1);
    expect(gardenOf(without).basket).toEqual({});
    expect(thingsOf(without).honey).toBe(0);
    const withHive = games(built(start, 'beehive'), 6);
    const hive = gardenOf(withHive);
    expect(GARDEN.pollinatedFruitEvery).toBeLessThan(GARDEN.fruitEvery);
    expect(hive.areas.meadow!.plants[0].produce).toBe(2);
    expect(hive.areas.flowerbed!.plants[0].produce).toBe(1);
    // Owner, 2026-12-14: the honey stays in the hive (every 4th game) until collected.
    expect(hive.basket).toEqual({});
    expect(thingsOf(withHive).honey).toBe(1);
    // Never past the hive's cap.
    const full = games(built(start, 'beehive'), 4 * GARDEN.hiveHoney + 8);
    expect(thingsOf(full).honey).toBe(GARDEN.hiveHoney);
    expect(GARDEN.hiveHoney).toBe(5);
  });

  it('collects the honey into the basket (a free change), as much as there is room for', () => {
    const collect = { kind: 'collect-honey', grade: '2', args: {} };
    const hive = (honey: number, basket: Record<string, number> = {}) =>
      withPart(withGarden(built(wallet(), 'beehive'), { ...emptyGarden(), basket }), THINGS_PART, {
        ...thingsOf(built(wallet(), 'beehive')),
        honey,
      });
    let r = play(hive(3), progress(), batch([], [collect]));
    expect(gardenOf(r.wallet).basket).toEqual({ honey: 3 });
    expect(thingsOf(r.wallet).honey).toBe(0);
    expect(r.entries.map((e) => [e.why, e.n])).toEqual([['change', 0]]);
    // The basket's limit: the rest stays in the hive.
    r = play(hive(4, { honey: GARDEN.basketMax - 1 }), progress(), batch([], [collect]));
    expect(gardenOf(r.wallet).basket.honey).toBe(GARDEN.basketMax);
    expect(thingsOf(r.wallet).honey).toBe(3);
    // Nothing in the hive: nothing happens; arguments are refused.
    const empty = hive(0);
    expect(play(empty, progress(), batch([], [collect])).wallet.parts).toEqual(empty.parts);
    expect(
      parseBatch(
        { version: 1, id: 'batch-h0001', games: [], changes: [{ ...collect, args: { n: 2 } }] },
        NOW,
      ),
    ).toBeNull();
  });

  it('stores what is built strictly: unknown ids and repeats dropped, in order', () => {
    const w = {
      ...wallet(),
      parts: { things: { version: 1, built: ['krmelec', 'x', 'nut-bowl', 'krmelec'] } },
    };
    expect(thingsOf(w)).toEqual({ version: 1, built: ['nut-bowl', 'krmelec'], honey: 0 });
    expect(thingsOf({ parts: { things: { version: 2, built: ['krmelec'] } } })).toEqual({
      version: 1,
      built: [],
      honey: 0,
    });
    // Honey: a whole count up to the hive's cap.
    for (const [honey, read] of [
      [3, 3],
      [99, GARDEN.hiveHoney],
      [-1, 0],
      [1.5, 0],
      ['2', 0],
    ] as const)
      expect(thingsOf({ parts: { things: { version: 1, built: [], honey } } }).honey).toBe(read);
  });
});
