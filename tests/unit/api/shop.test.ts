import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Context } from '../../../server/core/http.js';
import { MemoryStore } from '../../../server/core/memory-store.js';
import { hashPassword } from '../../../server/core/password.js';
import { handle } from '../../../server/core/router.js';
import { SESSION_COOKIE, signSession } from '../../../server/core/session.js';
import { WRITE_TRIES } from '../../../server/core/store.js';
import { rebuildWallet } from '../../../src/lib/economy/ledger.js';
import {
  DAILY_GAME_CAP,
  EARN,
  COLUMN_TERMS,
  SEED_PRICE,
  SPELL_GAMES_TODAY,
  SPELL_PRICE,
  THING_TERMS,
} from '../../../src/lib/economy/numbers.js';
import { animalsOf, gardenOf, thingsOf, wishesOf } from '../../../src/lib/economy/yard.js';
import { emptyGarden, openAreas } from '../../../src/lib/garden/garden.js';
import { emptyWallet, walletKey, type WalletFile } from '../../../src/lib/economy/wallet.js';
import type { BatchGame, ResultsBatch } from '../../../src/lib/progress/batch.js';
import {
  historyIndexKey,
  historyKey,
  parseHistory,
  progressKey,
  userKey,
  usersKey,
  type HistoryFile,
} from '../../../src/lib/progress/files.js';

const NOW = Date.parse('2026-12-13T10:00:00.000Z');
const ORIGIN = 'https://hrave-uceni.test';
const KEY = 'test-session-key';
let bucket: MemoryStore;
let cookie: string;
const at = (now = NOW): Context => ({
  store: bucket,
  secrets: { sessionKey: KEY },
  now,
  log: console,
});

const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
  new Request(`${ORIGIN}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: ORIGIN, cookie, ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });

let ids = 0;
const shop = (body: Record<string, unknown>, now = NOW, headers: Record<string, string> = {}) =>
  handle(
    post(
      '/api/shop',
      { id: `buy-${String(++ids).padStart(6, '0')}`, tz: 60, grade: '2', ...body },
      headers,
    ),
    at(now),
  );
const results = (batch: ResultsBatch, now = NOW) => handle(post('/api/results', batch), at(now));
const answer = async (res: Response) =>
  (await res.json()) as { wallet: WalletFile; reason?: string; missing?: number };
const stored = () => bucket.json(walletKey('anicka')) as WalletFile;
const setWallet = (over: Partial<WalletFile>) =>
  bucket.set(walletKey('anicka'), { ...emptyWallet(new Date(NOW).toISOString()), ...over });

let games = 0;
function game(over: Partial<BatchGame> = {}): BatchGame {
  const id = `game-${String(++games).padStart(4, '0')}`;
  return {
    id,
    game: 'english:quiz',
    grade: '2',
    started: '2026-12-13T09:50:00.000Z',
    finished: true,
    result: { correct: 2, total: 2, mode: 'score' },
    seconds: 40,
    answers: [
      { item: `en:a${id}:cs-en`, right: true, at: '2026-12-13T09:50:10.000Z' },
      { item: `en:b${id}:cs-en`, right: true, at: '2026-12-13T09:50:20.000Z' },
    ],
    practised: [],
    tz: 60,
    ...over,
  };
}
const batch = (id: string, ...g: BatchGame[]): ResultsBatch => ({ version: 1, id, games: g });

beforeEach(async () => {
  bucket = new MemoryStore();
  bucket.set(usersKey, { version: 1, users: { anicka: { folder: 'anicka', active: true } } });
  bucket.set(userKey('anicka'), {
    version: 1,
    login: 'anicka',
    name: 'Anička',
    avatar: '',
    created: '2026-11-01T00:00:00.000Z',
    password: await hashPassword('tajne-heslo'),
    pin: null,
    sessionVersion: 1,
    failedLogins: 0,
    lastAttempt: null,
  });
  const value = await signSession({ user: 'anicka', version: 1, expires: NOW + 86_400_000 }, KEY);
  cookie = `${SESSION_COOKIE}=${value}`;
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('acorns from POST /api/results (F6)', () => {
  it('pays a finished game, keeps the line in the day’s history and answers the wallet', async () => {
    const res = await results(batch('batch-0001', game()));
    expect(res.status).toBe(200);
    const { wallet } = await answer(res);
    expect(wallet.acorns).toBeGreaterThanOrEqual(EARN.finished + EARN.good);
    expect(stored()).toEqual(wallet);
    const day = bucket.json(historyKey('anicka', '2026-12-13')) as HistoryFile;
    expect(day.ledger?.find((e) => e.why === 'game')).toMatchObject({
      n: EARN.finished + EARN.good,
      d: '2026-12-13',
      b: 'batch-0001',
    });
    // The app start gets it with the progress, in the same request.
    const start = await handle(
      new Request(`${ORIGIN}/api/progress`, { headers: { cookie } }),
      at(),
    );
    expect(((await start.json()) as { wallet: WalletFile }).wallet).toEqual(wallet);
  });

  it('pays a batch sent twice once, also after a write failed half way', async () => {
    bucket.beforeWrite = (key) => {
      if (key === walletKey('anicka')) throw new Error('R2 down');
    };
    const first = game();
    expect((await results(batch('batch-0001', first))).status).toBe(500);
    bucket.beforeWrite = null;
    const again = await answer(await results(batch('batch-0001', first)));
    const twice = await answer(await results(batch('batch-0001', first)));
    expect(twice.wallet.acorns).toBe(again.wallet.acorns);
    expect(again.wallet.acorns).toBe(
      EARN.finished + EARN.good + again.wallet.days['2026-12-13'].c.length * EARN.challenge,
    );
    expect(again.wallet.games).toBe(1);
  });

  it(`stops at ${DAILY_GAME_CAP} a local day, the games still stored`, async () => {
    for (let i = 0; i < 10; i++) await results(batch(`batch-cap-${i}`, game()));
    const w = stored();
    expect(w.days['2026-12-13'].g).toBe(DAILY_GAME_CAP);
    expect(w.games).toBe(10);
    const day = parseHistory(bucket.json(historyKey('anicka', '2026-12-13')))!;
    expect(day.games).toHaveLength(10);
    expect(day.ledger?.some((e) => e.capped === 1)).toBe(true);
  });

  it('takes an arrangement of the nest with a batch, or alone, keeping only owned things', async () => {
    setWallet({ acorns: 50 });
    expect((await shop({ kind: 'item', item: 'bow' })).status).toBe(200);
    const res = await results({
      version: 1,
      id: 'batch-dress',
      games: [],
      nest: { worn: { neck: null, head: 'crown', bubble: null }, placed: {} },
    });
    expect(res.status).toBe(200);
    expect(stored().nest.worn).toMatchObject({ neck: null, head: null, bubble: null });
  });
});

describe('POST /api/shop (F6)', () => {
  it('buys: one request, the price taken, the thing owned and on, the line in today’s history', async () => {
    setWallet({ acorns: 12 });
    const res = await shop({ kind: 'item', item: 'beanie' });
    expect(res.status).toBe(200);
    const { wallet } = await answer(res);
    expect(wallet.acorns).toBe(4);
    expect(wallet.nest.worn.head).toBe('beanie');
    expect(stored()).toEqual(wallet);
    expect(bucket.json(historyIndexKey('anicka'))).toEqual({
      version: 1,
      days: ['2026-12-13'],
    });
    const day = bucket.json(historyKey('anicka', '2026-12-13')) as HistoryFile;
    expect(day.ledger).toEqual([
      expect.objectContaining({ n: -8, why: 'shop', kind: 'item', args: { item: 'beanie' } }),
    ]);
  });

  it('pays a purchase sent twice once, and writes its line even after the history write failed', async () => {
    setWallet({ acorns: 12 });
    const body = { id: 'buy-repeat-1', tz: 60, grade: '2', kind: 'item', item: 'bow' };
    bucket.beforeWrite = (key) => {
      if (key.includes('/history/2026-')) throw new Error('R2 down');
    };
    expect((await handle(post('/api/shop', body), at())).status).toBe(500);
    bucket.beforeWrite = null;
    const again = await answer(await handle(post('/api/shop', body), at()));
    expect(again.wallet.acorns).toBe(7);
    const day = bucket.json(historyKey('anicka', '2026-12-13')) as HistoryFile;
    expect(day.ledger).toHaveLength(1);
  });

  it('refuses with the reason and the wallet: too few acorns, locked, owned', async () => {
    setWallet({ acorns: 3 });
    const short = await shop({ kind: 'item', item: 'bow' });
    expect(short.status).toBe(409);
    expect(await answer(short)).toMatchObject({
      reason: 'short',
      missing: 2,
      wallet: { acorns: 3 },
    });
    setWallet({ acorns: 100 });
    expect(await answer(await shop({ kind: 'item', item: 'wizard-hat' }))).toMatchObject({
      reason: 'locked',
    });
    await shop({ kind: 'item', item: 'bow' });
    expect(await answer(await shop({ kind: 'item', item: 'bow' }))).toMatchObject({
      reason: 'owned',
    });
  });

  it('unlocks by the learning in progress.json', async () => {
    setWallet({ acorns: 100 });
    const items = Object.fromEntries(
      Array.from({ length: 30 }, (_, i) => [
        `en:w${i}:cs-en`,
        { l: 4, r: 4, w: 0, t: '2026-12-12T10:00:00.000Z' },
      ]),
    );
    bucket.set(progressKey('anicka'), {
      version: 1,
      updated: '2026-12-12T10:00:00.000Z',
      items,
      best: {},
      recent: [],
      applied: [],
    });
    expect((await shop({ kind: 'item', item: 'wizard-hat' })).status).toBe(200);
  });

  it('recolours, casts a spell until the child’s midnight, feeds', async () => {
    setWallet({ acorns: 20 });
    await shop({ kind: 'item', item: 'bow' });
    const red = await answer(await shop({ kind: 'recolor', item: 'bow', hue: 2 }));
    expect(red.wallet.nest.colors).toEqual({ bow: 2 });
    // 23:30 UTC is already the 14th in Prague (tz +60).
    const late = Date.parse('2026-12-13T23:30:00.000Z');
    // Only after SPELL_GAMES_TODAY games finished that local day (the ones of the 13th do not count).
    await results(batch('batch-s-0', game()), late - 60_000);
    expect(await answer(await shop({ kind: 'spell', spell: 'rainbow' }, late))).toMatchObject({
      reason: 'games',
      missing: SPELL_GAMES_TODAY,
    });
    const tonight = (): BatchGame => game({ started: '2026-12-13T23:10:00.000Z' });
    await results(batch('batch-s-1', tonight()), late - 50_000);
    expect(await answer(await shop({ kind: 'spell', spell: 'rainbow' }, late))).toMatchObject({
      reason: 'games',
      missing: SPELL_GAMES_TODAY - 1,
    });
    await results(batch('batch-s-2', tonight()), late - 40_000);
    const before = stored().acorns;
    const spell = await answer(await shop({ kind: 'spell', spell: 'rainbow' }, late));
    expect(spell.wallet.nest.spells).toEqual({ rainbow: '2026-12-14' });
    expect(spell.wallet.acorns).toBe(before - SPELL_PRICE);
    // One spell at a time: the same again is refused, another replaces it (no refund).
    expect(
      await answer(await shop({ kind: 'spell', spell: 'rainbow' }, late + 1000)),
    ).toMatchObject({ reason: 'active' });
    const swap = await answer(await shop({ kind: 'spell', spell: 'bubbles' }, late + 2000));
    expect(swap.wallet.nest.spells).toEqual({ bubbles: '2026-12-14' });
    expect(swap.wallet.acorns).toBe(spell.wallet.acorns - SPELL_PRICE);
    // Food is grown, never bought (owner, 2026-12-14).
    expect(await answer(await shop({ kind: 'food', item: 'food-apple' }))).toMatchObject({
      reason: 'unknown',
    });
    const day = parseHistory(bucket.json(historyKey('anicka', '2026-12-13')))!;
    // Rebuilt: the latest spell only (kept for the UTC day it was cast, as every rebuilt spell).
    expect(Object.keys(rebuildWallet([day], stored().updated).nest.spells)).toEqual(['bubbles']);
  });

  it('answers 409 unknown to a kind it cannot read, 400 to what is not a purchase, 403 from another site, 401 logged out', async () => {
    expect(await answer(await shop({ kind: 'item' }))).toMatchObject({ reason: 'unknown' });
    expect((await handle(post('/api/shop', { kind: 'item', item: 'bow' }), at())).status).toBe(400);
    expect((await handle(post('/api/shop', 'not json'), at())).status).toBe(400);
    expect(
      (await shop({ kind: 'item', item: 'bow' }, NOW, { origin: 'https://evil.test' })).status,
    ).toBe(403);
    cookie = '';
    expect((await shop({ kind: 'item', item: 'bow' })).status).toBe(401);
  });

  it('answers 503 when another writer wins every try, and nothing is paid', async () => {
    setWallet({ acorns: 20 });
    let tries = 0;
    bucket.beforeWrite = (key) => {
      if (key === walletKey('anicka')) {
        tries++;
        bucket.set(key, { ...stored(), updated: `2026-12-13T10:00:0${tries}.000Z` });
      }
    };
    const res = await shop({ kind: 'item', item: 'bow' });
    bucket.beforeWrite = null;
    expect(res.status).toBe(503);
    expect(tries).toBe(WRITE_TRIES);
    expect(stored().acorns).toBe(20);
  });

  it('keeps a ledger that rebuilds the wallet', async () => {
    for (let i = 0; i < 4; i++) await results(batch(`batch-l-${i}`, game()), NOW + i * 1000);
    await shop({ kind: 'item', item: 'bow' }, NOW + 10_000);
    await shop({ kind: 'recolor', item: 'bow', hue: 1 }, NOW + 11_000);
    const day = parseHistory(bucket.json(historyKey('anicka', '2026-12-13')))!;
    const rebuilt = rebuildWallet([day], stored().updated);
    expect(rebuilt.acorns).toBe(stored().acorns);
    expect(rebuilt.games).toBe(4);
    expect(rebuilt.nest.owned).toEqual(stored().nest.owned);
    expect(rebuilt.nest.colors).toEqual({ bow: 1 });
  });
});

describe('the garden, the animals and the wishes on the API (F6b, Garden v2)', () => {
  const garden = () => gardenOf(stored());
  const meadow = () => garden().areas.meadow!;
  const cell = (col: number, row: number) => ({ area: 'meadow', col, row });

  it('the first game opens Záhonek free in any grade; seeds, columns and areas are one request each', async () => {
    setWallet({ acorns: 60 });
    const bed = (col: number, row: number) => ({ area: 'flowerbed', col, row });
    // No area yet: nothing to sow in, no area to buy (the first comes with a game).
    expect(await answer(await shop({ kind: 'seed', seed: 'lettuce', ...bed(0, 0) }))).toMatchObject(
      {
        reason: 'locked',
      },
    );
    expect(await answer(await shop({ kind: 'area', area: 'flowerbed' }))).toMatchObject({
      reason: 'locked',
    });
    // A game of grade 2 opens Záhonek (grade 1's area), never Louka first (owner).
    await results(batch('batch-a-1', game()));
    expect(garden().areas).toEqual({ flowerbed: { columns: 1, plants: [] } });
    const acorns = stored().acorns;
    // A tree needs 2 × 2: one column is not enough.
    expect(await answer(await shop({ kind: 'seed', seed: 'apple', ...bed(0, 0) }))).toMatchObject({
      reason: 'plot',
    });
    // Widened from a grade 2 page (the album checked is grade 2's, in the browser).
    expect((await shop({ kind: 'column', area: 'flowerbed' })).status).toBe(200);
    expect(garden().areas.flowerbed!.columns).toBe(2);
    expect((await shop({ kind: 'seed', seed: 'apple', ...bed(0, 0) })).status).toBe(200);
    expect(garden().areas.flowerbed!.plants).toEqual([
      { seed: 'apple', col: 0, row: 0, growth: 0, produce: 0, cared: false },
    ]);
    expect(stored().acorns).toBe(acorns - COLUMN_TERMS[2].price - SEED_PRICE.tree);
    const day = parseHistory(bucket.json(historyKey('anicka', '2026-12-13')))!;
    expect(day.ledger?.filter((e) => e.why === 'shop').map((e) => e.kind)).toEqual([
      'column',
      'seed',
    ]);
    // Taken, another area's seed, an area not open, not a seed.
    expect(await answer(await shop({ kind: 'seed', seed: 'lettuce', ...bed(1, 1) }))).toMatchObject(
      {
        reason: 'plot',
      },
    );
    expect(await answer(await shop({ kind: 'seed', seed: 'oats', ...bed(1, 1) }))).toMatchObject({
      reason: 'area',
    });
    expect(await answer(await shop({ kind: 'seed', seed: 'oats', ...cell(0, 0) }))).toMatchObject({
      reason: 'locked',
    });
    expect(await answer(await shop({ kind: 'seed', seed: 'cactus', ...bed(0, 0) }))).toMatchObject({
      reason: 'unknown',
    });
    // A further area: 20 acorns (its grade's album is checked by the browser, which has the content).
    expect((await shop({ kind: 'area', area: 'meadow' })).status).toBe(200);
    expect(meadow()).toEqual({ columns: 1, plants: [] });
    // One garden for the account: another grade's page buys into the same garden.
    expect((await shop({ kind: 'seed', seed: 'oats', ...cell(0, 1), grade: '1' })).status).toBe(
      200,
    );
    expect(meadow().plants).toHaveLength(1);
    // A request without a grade the app has is not one.
    for (const grade of [undefined, '9'])
      expect((await shop({ kind: 'column', area: 'meadow', grade })).status).toBe(400);
  });

  it('builds a feeding place; food from the basket rides with a batch; its animal comes with the next game on the game’s local day', async () => {
    const basket = { garden: { ...emptyGarden(), basket: { apple: 2 } } };
    const pour = (id: string) =>
      results({
        version: 1,
        id,
        games: [],
        changes: [{ kind: 'basket-food', grade: '2', args: { produce: 'apple', to: 'bowl' } }],
      });
    setWallet({ acorns: 15, games: 4, parts: basket });
    // The bowl by the fence is not built yet: the food stays in the basket.
    await pour('batch-f-0');
    expect(gardenOf(stored()).basket).toEqual({ apple: 2 });
    // Food is never bought (owner, 2026-12-14).
    expect(await answer(await shop({ kind: 'feeder', food: 'apple' }))).toMatchObject({
      reason: 'unknown',
    });
    // Built after 5 games (the wallet counts them), for its price.
    expect(await answer(await shop({ kind: 'build', thing: 'bowl' }))).toMatchObject({
      reason: 'locked',
    });
    setWallet({ acorns: 15, games: 5, parts: basket });
    expect((await shop({ kind: 'build', thing: 'bowl' })).status).toBe(200);
    expect(stored().acorns).toBe(15 - THING_TERMS.bowl.price);
    expect(thingsOf(stored()).built).toEqual(['bowl']);
    expect(await answer(await shop({ kind: 'build', thing: 'bowl' }))).toMatchObject({
      reason: 'owned',
    });
    await pour('batch-f-1');
    // The bowl is full until its animal comes: the second apple stays.
    await pour('batch-f-2');
    expect(animalsOf(stored()).food).toEqual({ bowl: 'apple' });
    expect(gardenOf(stored()).basket).toEqual({ apple: 1 });
    expect(stored().acorns).toBe(15 - THING_TERMS.bowl.price);
    await results(batch('batch-f-3', game()));
    // The hedgehog (and the mouse: a basket with something in it).
    expect(animalsOf(stored())).toMatchObject({
      food: {},
      visits: { hedgehog: 1, mouse: 1 },
      today: { day: '2026-12-13', ids: ['hedgehog', 'mouse'] },
    });
  });

  it('opens a wish after 5 games, only from a tamed friend; the gift from the basket rides with a batch', async () => {
    setWallet({
      acorns: 20,
      parts: {
        things: { version: 1, built: ['bowl'] },
        garden: { ...emptyGarden(), basket: { apple: 4 } },
      },
    });
    const change = (id: string, kind: string, args: Record<string, unknown>, now: number) =>
      results({ version: 1, id, games: [], changes: [{ kind, grade: '2', args }] }, now);
    for (let i = 0; i < 5; i++) await results(batch(`batch-w-${i}`, game()), NOW + i * 1000);
    // No friend yet: no wish (only friends wish).
    expect(wishesOf(stored())).toMatchObject({ open: null, games: 5 });
    // The hedgehog fed three times: a friend, and the next game opens its wish.
    for (let i = 0; i < 3; i++) {
      await change(
        `batch-t-f${i}`,
        'basket-food',
        { produce: 'apple', to: 'bowl' },
        NOW + 6000 + i * 2000,
      );
      await results(batch(`batch-t-${i}`, game()), NOW + 7000 + i * 2000);
    }
    expect(animalsOf(stored()).visits.hedgehog).toBe(3);
    expect(wishesOf(stored()).open?.id).toBe('hedgehog-apple');
    expect(await answer(await shop({ kind: 'gift', wish: 'hedgehog-apple' }))).toMatchObject({
      reason: 'unknown',
    });
    // Another wish than the open one: nothing.
    await change('batch-w-x', 'basket-gift', { wish: 'snail-lettuce' }, NOW + 20_000);
    expect(wishesOf(stored()).open?.id).toBe('hedgehog-apple');
    const acorns = stored().acorns;
    await change('batch-w-g', 'basket-gift', { wish: 'hedgehog-apple' }, NOW + 21_000);
    expect(stored().acorns).toBe(acorns);
    expect(gardenOf(stored()).basket).toEqual({});
    expect(wishesOf(stored()).fulfilled).toEqual(['hedgehog-apple']);
  });

  it('a watering round fills the can by right answers, games bring sunshine; free changes ride with a batch; the rebuild makes areas, columns and the basket again', async () => {
    setWallet({ acorns: 60 });
    // The first game opens Záhonek; Louka is bought.
    await results(batch('batch-g-0', game()));
    await shop({ kind: 'area', area: 'meadow' });
    await shop({ kind: 'column', area: 'meadow' });
    await shop({ kind: 'seed', seed: 'hazel', ...cell(1, 0) });
    await shop({ kind: 'seed', seed: 'oats', ...cell(0, 0) });
    const watering = game({ variant: 'garden', result: { correct: 1, total: 2, mode: 'score' } });
    await results(batch('batch-g-1', watering));
    expect(garden()).toMatchObject({ water: 1, games: 1 });
    for (let i = 0; i < 3; i++) await results(batch(`batch-g-r${i}`, game()), NOW + i * 1000);
    // The 4th game's weed at the oats (plants first, by column: owner, 2026-12-14), pulled
    // by its question answered right (`garden-weed-meadow-0-0`, its cell; a game that is no sunshine).
    expect(garden().weeds).toEqual([{ area: 'meadow', col: 0, row: 0, at: 4 }]);
    const weed = game({
      variant: 'garden-weed-meadow-0-0',
      result: { correct: 1, total: 1, mode: 'score' },
    });
    await results(batch('batch-g-w', weed), NOW + 4000);
    expect(garden()).toMatchObject({ weeds: [], games: 4 });
    for (let i = 3; i < 9; i++)
      await results(batch(`batch-g-r${i}`, game()), NOW + i * 1000 + 2000);
    expect(meadow().plants[0]).toMatchObject({ seed: 'hazel', growth: 4, produce: 2 });
    // The 8th game's weed at the oats again: it stays in its cell, the oats with it.
    expect(garden().weeds).toEqual([{ area: 'meadow', col: 0, row: 0, at: 8 }]);
    // Changes alone in a batch, in the order made; strictly read.
    const changed = await results(
      {
        version: 1,
        id: 'batch-g-3',
        games: [],
        changes: [
          { kind: 'harvest', grade: '2', args: cell(1, 1) },
          { kind: 'remove-plant', grade: '2', args: cell(0, 0) },
        ],
      },
      NOW + 60_000,
    );
    expect(changed.status).toBe(200);
    expect(meadow().plants.map((p) => p.seed)).toEqual(['hazel']);
    expect(garden().basket).toEqual({ hazelnut: 2 });
    // The oats pulled out: their weed stays in the cell.
    expect(garden().weeds).toEqual([{ area: 'meadow', col: 0, row: 0, at: 8 }]);
    const bad = await results({
      version: 1,
      id: 'batch-g-4',
      games: [],
      changes: [{ kind: 'seed', grade: '2', args: { seed: 'oats', ...cell(0, 0) } }],
    } as ResultsBatch);
    expect(bad.status).toBe(422);
    // The lines are in today's history, so a rebuild makes the same garden.
    const day = parseHistory(bucket.json(historyKey('anicka', '2026-12-13')))!;
    expect(day.ledger?.filter((e) => e.why === 'change').map((e) => e.i)).toEqual([0, 1]);
    const rebuilt = rebuildWallet([day], stored().updated);
    // (Acorns are not compared: the 60 set by hand at the start are no ledger line.)
    expect(rebuilt.parts).toEqual(stored().parts);
    expect(openAreas(gardenOf(rebuilt))).toEqual(['flowerbed', 'meadow']);
    expect(gardenOf(rebuilt).areas.meadow).toMatchObject({ columns: 2 });
    expect(gardenOf(rebuilt).basket).toEqual({ hazelnut: 2 });
  });
});
