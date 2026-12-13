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
  GIFT_PRICES,
  SEED_PRICE,
  SPELL_PRICE,
} from '../../../src/lib/economy/numbers.js';
import { feederOf, gardenOf, wishesOf } from '../../../src/lib/economy/yard.js';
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
    await shop({ kind: 'item', item: 'ladybird' });
    const red = await answer(await shop({ kind: 'recolor', item: 'ladybird', hue: 2 }));
    expect(red.wallet.nest.colors).toEqual({ ladybird: 2 });
    // 23:30 UTC is already the 14th in Prague (tz +60).
    const late = Date.parse('2026-12-13T23:30:00.000Z');
    const spell = await answer(await shop({ kind: 'spell', spell: 'rainbow' }, late));
    expect(spell.wallet.nest.spells).toEqual({ rainbow: '2026-12-14' });
    expect(spell.wallet.acorns).toBe(red.wallet.acorns - SPELL_PRICE);
    const fed = await answer(await shop({ kind: 'food', item: 'food-apple' }));
    expect(fed.wallet.nest.meals.lastMeal).toBe('snack');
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

describe('the garden, the feeder and the wishes on the API (F6b)', () => {
  const garden = () => gardenOf(stored(), '2');

  it('sows a seed in the garden of the page’s grade: one request, the line in today’s history', async () => {
    setWallet({ acorns: 12 });
    const res = await shop({ kind: 'seed', seed: 'apple', plot: 1 });
    expect(res.status).toBe(200);
    expect(garden().plots[1]).toMatchObject({ seed: 'apple', growth: 0 });
    expect(stored().acorns).toBe(12 - SEED_PRICE.tree);
    const day = parseHistory(bucket.json(historyKey('anicka', '2026-12-13')))!;
    expect(day.ledger?.at(-1)).toMatchObject({ why: 'shop', kind: 'seed', gr: '2' });
    // Taken, closed, locked, or not a seed.
    expect(await answer(await shop({ kind: 'seed', seed: 'daisy', plot: 1 }))).toMatchObject({
      reason: 'plot',
    });
    expect(await answer(await shop({ kind: 'seed', seed: 'daisy', plot: 6 }))).toMatchObject({
      reason: 'plot',
    });
    expect(await answer(await shop({ kind: 'seed', seed: 'cherry', plot: 2 }))).toMatchObject({
      reason: 'locked',
    });
    expect(await answer(await shop({ kind: 'seed', seed: 'cactus', plot: 2 }))).toMatchObject({
      reason: 'unknown',
    });
    // Another grade's page: that grade's garden, the same wallet.
    expect((await shop({ kind: 'seed', seed: 'daisy', plot: 0, grade: '1' })).status).toBe(200);
    expect(gardenOf(stored(), '1').plots[0]).toMatchObject({ seed: 'daisy' });
    expect(garden().plots[0]).toBeNull();
    // A request without a grade the app has is not one.
    for (const grade of [undefined, '9'])
      expect((await shop({ kind: 'seed', seed: 'daisy', plot: 2, grade })).status).toBe(400);
  });

  it('fills the feeder; its visitor comes with the next game on the game’s local day', async () => {
    setWallet({ acorns: 5 });
    expect((await shop({ kind: 'feeder', food: 'apple' })).status).toBe(200);
    expect(await answer(await shop({ kind: 'feeder', food: 'seeds' }))).toMatchObject({
      reason: 'full',
    });
    expect(feederOf(stored()).food).toBe('apple');
    await results(batch('batch-f-1', game()));
    expect(feederOf(stored())).toMatchObject({
      food: null,
      visitor: { id: 'hedgehog', day: '2026-12-13' },
    });
  });

  it('opens a wish after 5 games; the gift for it is one request', async () => {
    for (let i = 0; i < 5; i++) await results(batch(`batch-w-${i}`, game()), NOW + i * 1000);
    expect(wishesOf(stored()).open?.id).toBe('ladybird-flower');
    expect(await answer(await shop({ kind: 'gift', wish: 'snail-lettuce' }))).toMatchObject({
      reason: 'no-wish',
    });
    const acorns = stored().acorns;
    expect((await shop({ kind: 'gift', wish: 'ladybird-flower' })).status).toBe(200);
    expect(stored().acorns).toBe(acorns - GIFT_PRICES['ladybird-flower']);
    expect(wishesOf(stored()).fulfilled).toEqual(['ladybird-flower']);
  });

  it('a watering round waters, games rain; free changes ride with a batch, no request of their own', async () => {
    setWallet({ acorns: 10 });
    await shop({ kind: 'seed', seed: 'daisy', plot: 0 });
    const watering = game({ variant: 'garden', result: { correct: 1, total: 2, mode: 'score' } });
    await results(batch('batch-g-1', watering));
    expect(garden()).toMatchObject({ water: 2, games: 0 });
    await results(batch('batch-g-2', game()));
    expect(garden().games).toBe(1);
    expect(garden().plots[0]).toMatchObject({ seed: 'daisy', growth: 1 });
    // Changes alone in a batch, in the order made; strictly read.
    const moved = await results({
      version: 1,
      id: 'batch-g-3',
      games: [],
      changes: [
        { kind: 'move-plant', grade: '2', args: { from: 0, to: 3 } },
        { kind: 'remove-plant', grade: '2', args: { plot: 3 } },
      ],
    });
    expect(moved.status).toBe(200);
    expect(garden().plots.every((p) => p === null)).toBe(true);
    const bad = await results({
      version: 1,
      id: 'batch-g-4',
      games: [],
      changes: [{ kind: 'seed', grade: '2', args: { seed: 'daisy', plot: 0 } }],
    } as ResultsBatch);
    expect(bad.status).toBe(422);
    // The changes' lines are in today's history, so a rebuild makes the same garden.
    const day = parseHistory(bucket.json(historyKey('anicka', '2026-12-13')))!;
    expect(day.ledger?.filter((e) => e.why === 'change').map((e) => e.i)).toEqual([0, 1]);
    const rebuilt = rebuildWallet([day], stored().updated);
    // (Acorns are not compared: the 10 set by hand at the start are no ledger line.)
    expect(rebuilt.parts).toEqual(stored().parts);
  });
});
