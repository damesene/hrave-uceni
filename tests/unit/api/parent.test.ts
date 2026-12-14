import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Context } from '../../../server/core/http.js';
import { MemoryStore } from '../../../server/core/memory-store.js';
import { PIN_FAILURES_BEFORE_WAIT, PIN_WAIT_SECONDS } from '../../../server/core/parent.js';
import { hashPassword } from '../../../server/core/password.js';
import { handle } from '../../../server/core/router.js';
import { PARENT_TOKEN_MINUTES, signParentToken } from '../../../server/core/session.js';
import { rebuildWallet } from '../../../src/lib/economy/ledger.js';
import { parseWallet, walletKey, type WalletFile } from '../../../src/lib/economy/wallet.js';
import { rebuildProgress } from '../../../src/lib/progress/apply.js';
import type { ResultsBatch } from '../../../src/lib/progress/batch.js';
import { decodeBundle } from '../../../src/lib/progress/bundle.js';
import {
  historyIndexKey,
  historyKey,
  parseHistory,
  parseProgress,
  progressKey,
  userKey,
  usersKey,
  type HistoryFile,
  type ProgressFile,
  type UserFile,
} from '../../../src/lib/progress/files.js';

const NOW = Date.parse('2026-12-13T10:00:00.000Z');
const KEY = 'test-session-key';
const ORIGIN = 'https://hrave-uceni.test';
let bucket: MemoryStore;
const at = (now: number): Context => ({
  store: bucket,
  secrets: { sessionKey: KEY },
  now,
  log: console,
});
let cookie: string;

async function addUser(over: Partial<UserFile> = {}) {
  const user: UserFile = {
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
    ...over,
  };
  bucket.set(usersKey, { version: 1, users: { anicka: { folder: 'anicka', active: true } } });
  bucket.set(userKey('anicka'), user);
}

const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
  new Request(`${ORIGIN}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: ORIGIN, cookie, ...headers },
    body: JSON.stringify(body),
  });

const unlock = (pin?: string, now = NOW) =>
  handle(post('/api/parent/unlock', pin === undefined ? {} : { pin }), at(now));

async function token(pin?: string): Promise<string> {
  const res = await unlock(pin);
  expect(res.status).toBe(200);
  return ((await res.json()) as { token: string }).token;
}

const month = (t: string, query = 'month=2026-12&progress=1', now = NOW) =>
  handle(
    new Request(`${ORIGIN}/api/parent?${query}`, {
      headers: { cookie, 'x-parent-token': t },
    }),
    at(now),
  );

const item = (t: string, body: unknown, now = NOW, headers: Record<string, string> = {}) =>
  handle(post('/api/parent/items', body, { 'x-parent-token': t, ...headers }), at(now));

const batch = (id: string, started: string): ResultsBatch => ({
  version: 1,
  id,
  games: [
    {
      id: `game-${id}`,
      game: 'math:problems',
      grade: '2',
      started,
      finished: true,
      result: { correct: 1, total: 2, mode: 'score' },
      seconds: 60,
      answers: [
        { item: 'math:15-9', right: false, at: started, g: '7' },
        { item: 'math:7+8', right: true, at: started },
      ],
      practised: [],
    },
  ],
});

async function play(id: string, started: string, received = started) {
  const res = await handle(post('/api/results', batch(id, started)), at(Date.parse(received)));
  expect(res.status).toBe(200);
}

beforeEach(async () => {
  bucket = new MemoryStore();
  await addUser();
  const res = await handle(
    post('/api/login', { login: 'anicka', password: 'tajne-heslo' }),
    at(NOW),
  );
  cookie = res.headers.get('set-cookie')!.split(';')[0];
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('POST /api/parent/unlock', () => {
  it('without a PIN gives a 30-minute token at once', async () => {
    const res = await unlock();
    expect(res.status).toBe(200);
    const body = (await res.json()) as { token: string; expires: string };
    expect(body.token).toMatch(/^[\w-]+\.[\w-]+$/);
    expect(Date.parse(body.expires)).toBe(NOW + PARENT_TOKEN_MINUTES * 60_000);
    // Nothing set in a cookie: the app keeps the token in memory.
    expect(res.headers.get('set-cookie')).toBeNull();
  });

  it('with a PIN: asks for it, refuses a wrong one, takes the right one', async () => {
    await addUser({ pin: await hashPassword('2468') });
    expect(await (await unlock()).json()).toEqual({ error: 'pin' });
    expect((await unlock('1111')).status).toBe(403);
    expect((await unlock('12a4')).status).toBe(403);
    expect((bucket.json(userKey('anicka')) as UserFile).failedPins).toBe(1);
    expect((await unlock('2468')).status).toBe(200);
    expect(bucket.json(userKey('anicka'))).toMatchObject({ failedPins: 0, lastPinAttempt: null });
  });

  it(`waits ${PIN_WAIT_SECONDS} s after ${PIN_FAILURES_BEFORE_WAIT} wrong PINs, apart from logins`, async () => {
    await addUser({ pin: await hashPassword('2468') });
    for (let i = 0; i < PIN_FAILURES_BEFORE_WAIT; i++)
      expect((await unlock('0000', NOW + i)).status).toBe(403);
    const wait = await unlock('2468', NOW + 1000);
    expect(wait.status).toBe(429);
    expect(Number(wait.headers.get('retry-after'))).toBeGreaterThan(55);
    expect((bucket.json(userKey('anicka')) as UserFile).failedLogins).toBe(0);
    expect((await unlock('2468', NOW + 61_000)).status).toBe(200);
  });

  it('parallel guesses take turns: one derivation per claimed try', async () => {
    await addUser({ pin: await hashPassword('2468') });
    const statuses = (
      await Promise.all(Array.from({ length: 12 }, (_, i) => unlock(String(1000 + i))))
    ).map((r) => r.status);
    const counted = (bucket.json(userKey('anicka')) as UserFile).failedPins!;
    expect(statuses.filter((s) => s === 403)).toHaveLength(counted);
    expect(statuses.every((s) => s === 403 || s === 429)).toBe(true);
    expect(counted).toBeLessThan(12);
  });

  it('needs the session and the site itself', async () => {
    cookie = '';
    expect((await unlock()).status).toBe(401);
    expect(
      (await handle(post('/api/parent/unlock', {}, { origin: 'https://evil.test' }), at(NOW)))
        .status,
    ).toBe(403);
  });
});

describe('GET /api/parent', () => {
  it('needs the parent token of this user and session', async () => {
    expect(await (await month('')).json()).toEqual({ error: 'locked' });
    // The session cookie's value is signed differently: no stand-in for the token.
    expect((await month(cookie.split('=')[1])).status).toBe(403);
    const old = await signParentToken({ user: 'anicka', version: 0, expires: NOW + 60_000 }, KEY);
    expect((await month(old)).status).toBe(403);
    const t = await token();
    expect((await month(t, undefined, NOW + PARENT_TOKEN_MINUTES * 60_000)).status).toBe(403);
    expect((await month(t)).status).toBe(200);
  });

  it('a new or removed PIN ends an open parent view, the child stays logged in', async () => {
    const t = await token();
    expect((await month(t)).status).toBe(200);
    // What `pnpm user:pin` writes: a new PIN and pinVersion + 1.
    const user = bucket.json(userKey('anicka')) as UserFile;
    bucket.set(userKey('anicka'), { ...user, pin: await hashPassword('2468'), pinVersion: 1 });
    expect(await (await month(t)).json()).toEqual({ error: 'locked' });
    const progress = await handle(
      new Request(`${ORIGIN}/api/progress`, { headers: { cookie } }),
      at(NOW),
    );
    expect(progress.status).toBe(200);
    // A token without a PIN version (made before) is not one either.
    const before = await signParentToken(
      { user: 'anicka', version: 1, expires: NOW + 60_000 },
      KEY,
    );
    expect((await month(before)).status).toBe(403);
    expect((await month(await token('2468'))).status).toBe(200);
  });

  it("gives the month's days and progress.json as stored, unparsed", async () => {
    await play('batch-0001', '2026-11-30T08:00:00.000Z');
    await play('batch-0002', '2026-12-01T08:00:00.000Z');
    await play('batch-0003', '2026-12-12T08:00:00.000Z');
    // A broken hand edit of a day is passed on: the browser shows the other days.
    bucket.set(historyKey('anicka', '2026-12-05'), '{ broken');
    const index = bucket.json(historyIndexKey('anicka')) as { days: string[] };
    bucket.set(historyIndexKey('anicka'), {
      version: 1,
      days: [...index.days, '2026-12-05', '2026-12-07'].sort(),
    });
    const t = await token();
    const before = bucket.reads;
    const res = await month(t);
    expect(res.status).toBe(200);
    const bundle = decodeBundle(new Uint8Array(await res.arrayBuffer()))!;
    expect(bundle.header.days).toEqual([
      '2026-11-30',
      '2026-12-01',
      '2026-12-05',
      '2026-12-07',
      '2026-12-12',
    ]);
    // The listed day without a file (2026-12-07) is left out.
    expect([...bundle.parts.keys()]).toEqual([
      'progress',
      '2026-12-01',
      '2026-12-05',
      '2026-12-12',
    ]);
    expect(bundle.parts.get('2026-12-05')).toBe('{ broken');
    const day = parseHistory(JSON.parse(bundle.parts.get('2026-12-12')!)) as HistoryFile;
    expect(day.games[0].answers[0]).toMatchObject({ item: 'math:15-9', right: false, g: '7' });
    expect(parseProgress(JSON.parse(bundle.parts.get('progress')!))).not.toBeNull();
    // user.json, the index, progress.json and the month's four listed days.
    expect(bucket.reads - before).toBe(7);
  });

  it('without progress=1 leaves progress.json out (an older month)', async () => {
    await play('batch-0001', '2026-11-30T08:00:00.000Z');
    const res = await month(await token(), 'month=2026-11');
    const bundle = decodeBundle(new Uint8Array(await res.arrayBuffer()))!;
    expect([...bundle.parts.keys()]).toEqual(['2026-11-30']);
  });

  it('refuses a bad month', async () => {
    const t = await token();
    expect((await month(t, 'month=2026-13')).status).toBe(400);
    expect((await month(t, '')).status).toBe(400);
  });

  it('gives the history of every grade in one month (the account has one)', async () => {
    await play('batch-0001', '2026-12-12T08:00:00.000Z');
    const other = batch('batch-0002', '2026-12-12T09:00:00.000Z');
    other.games[0].grade = '1';
    expect((await handle(post('/api/results', other), at(NOW))).status).toBe(200);
    const bundle = decodeBundle(new Uint8Array(await (await month(await token())).arrayBuffer()))!;
    const day = parseHistory(JSON.parse(bundle.parts.get('2026-12-12')!)) as HistoryFile;
    expect(day.games.map((g) => g.grade)).toEqual(['2', '1']);
    // The old route with a grade is gone.
    const old = await handle(
      new Request(`${ORIGIN}/api/parent/2?month=2026-12`, { headers: { cookie } }),
      at(NOW),
    );
    expect(old.status).toBe(404);
  });
});

describe('POST /api/parent/items', () => {
  it('"known" and "reset" change progress.json and are kept in the day', async () => {
    await play('batch-0001', '2026-12-13T08:00:00.000Z');
    const t = await token();
    const known = await item(t, { items: ['math:15-9'], action: 'known' });
    expect(known.status).toBe(200);
    type Answer = { actions: { item: string }[]; items: Record<string, unknown> };
    expect(((await known.json()) as Answer).items['math:15-9']).toMatchObject({ l: 4, w: 1 });
    const reset = await item(t, { items: ['math:7+8'], action: 'reset' }, NOW + 1000);
    expect(((await reset.json()) as Answer).items).toEqual({ 'math:7+8': null });
    const progress = bucket.json(progressKey('anicka')) as ProgressFile;
    expect(progress.items['math:15-9'].l).toBe(4);
    expect(progress.items).not.toHaveProperty('math:7+8');
    const day = bucket.json(historyKey('anicka', '2026-12-13')) as HistoryFile;
    expect(day.actions?.map((a) => a.action)).toEqual(['known', 'reset']);

    // user:rebuild makes the same progress from the history.
    const rebuilt = rebuildProgress([day], new Date(NOW).toISOString());
    expect(rebuilt.items).toEqual(progress.items);
  });

  it('changes many items in one request, written once', async () => {
    await play('batch-0001', '2026-12-13T08:00:00.000Z');
    const t = await token();
    const writes = bucket.writes;
    const items = ['math:15-9', 'math:7+8', 'en:hat:cs-en'];
    const res = await item(t, { items, action: 'known' });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { actions: unknown[]; items: Record<string, { l: number }> };
    expect(body.actions).toHaveLength(3);
    expect(Object.values(body.items).map((i) => i.l)).toEqual([4, 4, 4]);
    // The day and progress.json once each (the index already lists the day).
    expect(bucket.writes - writes).toBe(2);
    const day = bucket.json(historyKey('anicka', '2026-12-13')) as HistoryFile;
    expect(day.actions?.map((a) => a.item)).toEqual(expect.arrayContaining(items));
  });

  it('a change on a day without games lists the day', async () => {
    const t = await token();
    await item(t, { items: ['en:hat:cs-en'], action: 'known' });
    expect(bucket.json(historyIndexKey('anicka'))).toEqual({
      version: 1,
      days: ['2026-12-13'],
    });
  });

  it('needs the token, the site itself and an item and action it knows', async () => {
    const t = await token();
    expect((await item('', { items: ['math:7+8'], action: 'known' })).status).toBe(403);
    expect(
      (
        await item(t, { items: ['math:7+8'], action: 'known' }, NOW, {
          origin: 'https://evil.test',
        })
      ).status,
    ).toBe(403);
    const many = Array.from({ length: 101 }, (_, i) => `math:${i}+1`);
    for (const body of [
      { items: ['math:7+8'], action: 'delete' },
      { items: ['nope'], action: 'known' },
      { items: ['math:7+8', 'nope'], action: 'known' },
      { items: [], action: 'known' },
      { items: ['math:7+8', 'math:7+8'], action: 'known' },
      { items: many, action: 'known' },
      { item: 'math:7+8', action: 'known' },
    ])
      expect((await item(t, body)).status, JSON.stringify(body).slice(0, 60)).toBe(400);
    expect(bucket.json(progressKey('anicka'))).toBeUndefined();
  });
});

describe('user:rebuild makes what the API made, in arrival order', () => {
  const T = (minutes: number) => new Date(NOW + minutes * 60_000).toISOString();
  const rebuilt = () =>
    rebuildProgress(
      [bucket.json(historyKey('anicka', '2026-12-13')) as HistoryFile],
      new Date(NOW).toISOString(),
    ).items;
  const stored = () => (bucket.json(progressKey('anicka')) as ProgressFile).items;

  it('a batch sent offline arrives after "Vynulovat" of a game played before it', async () => {
    await play('batch-0001', T(-120));
    const t = await token();
    expect((await item(t, { items: ['math:15-9'], action: 'reset' }, NOW)).status).toBe(200);
    // Played at 9:30, offline; it reaches the API after the reset.
    await play('batch-0002', T(-30), T(1));
    expect(stored()['math:15-9']).toMatchObject({ l: 1, r: 0, w: 1 });
    expect(rebuilt()).toEqual(stored());
  });

  it('"Umí to" while a game is being played and sent in two parts', async () => {
    const t = await token();
    const part = (id: string, answers: object[], finished: boolean) => ({
      version: 1,
      id,
      games: [
        {
          id: 'game-long',
          game: 'math:problems',
          grade: '2',
          started: T(-5),
          finished,
          ...(finished ? { result: { correct: 0, total: 2, mode: 'score' }, seconds: 600 } : {}),
          answers,
          practised: [],
        },
      ],
    });
    const wrong = (minutes: number) => ({ item: 'math:15-9', right: false, at: T(minutes) });
    // The first part reaches the API before the parent's change, the second after it.
    let res = await handle(
      post('/api/results', part('batch-0011', [wrong(-4)], false)),
      at(NOW - 3 * 60_000),
    );
    expect(res.status).toBe(200);
    expect((await item(t, { items: ['math:15-9'], action: 'known' }, NOW)).status).toBe(200);
    res = await handle(
      post('/api/results', part('batch-0012', [wrong(-1)], true)),
      at(NOW + 60_000),
    );
    expect(res.status).toBe(200);
    // Known, then a wrong answer: down from 4 (live), and the same rebuilt.
    expect(stored()['math:15-9'].l).toBeLessThan(4);
    expect(rebuilt()).toEqual(stored());
    const day = bucket.json(historyKey('anicka', '2026-12-13')) as HistoryFile;
    expect(day.games[0].parts).toEqual([
      { rcv: T(-3), a: 1, p: 0 },
      { rcv: T(1), a: 1, p: 0 },
    ]);
  });
});

describe('POST /api/parent/acorns', () => {
  const acorns = (t: string, body: unknown, now = NOW, headers: Record<string, string> = {}) =>
    handle(post('/api/parent/acorns', body, { 'x-parent-token': t, ...headers }), at(now));
  const stored = () => parseWallet(bucket.json(walletKey('anicka')))!;
  const ledger = () =>
    (bucket.json(historyKey('anicka', '2026-12-13')) as HistoryFile).ledger ?? [];

  it('adds and takes acorns, never below zero, each a ledger line the rebuild repeats', async () => {
    await play('batch-0001', '2026-12-13T09:00:00.000Z');
    const earned = stored().acorns;
    expect(earned).toBeGreaterThan(0);
    const t = await token();
    let res = await acorns(t, { id: 'req-0001-add', delta: 10, note: 'za úklid' });
    expect(res.status).toBe(200);
    let body = (await res.json()) as { wallet: WalletFile; n: number };
    expect(body.n).toBe(10);
    expect(body.wallet.acorns).toBe(earned + 10);
    expect(stored().acorns).toBe(earned + 10);
    res = await acorns(t, { id: 'req-0002-take', delta: -200 }, NOW + 60_000);
    body = (await res.json()) as { wallet: WalletFile; n: number };
    expect(body).toMatchObject({ n: -(earned + 10), wallet: { acorns: 0 } });
    expect(ledger().filter((e) => e.why === 'parent')).toEqual([
      {
        at: new Date(NOW).toISOString(),
        n: 10,
        why: 'parent',
        p: 'req-0001-add',
        note: 'za úklid',
      },
      {
        at: new Date(NOW + 60_000).toISOString(),
        n: -(earned + 10),
        why: 'parent',
        p: 'req-0002-take',
      },
    ]);
    // Sent again: nothing changes twice.
    await acorns(t, { id: 'req-0001-add', delta: 10 }, NOW + 120_000);
    expect(stored().acorns).toBe(0);
    expect(ledger().filter((e) => e.why === 'parent')).toHaveLength(2);
    const day = parseHistory(bucket.json(historyKey('anicka', '2026-12-13')))!;
    const rebuilt = rebuildWallet([day], new Date(NOW).toISOString());
    expect(rebuilt.acorns).toBe(stored().acorns);
    expect(rebuilt.parts?.parentGifts).toEqual(stored().parts?.parentGifts);
    expect(bucket.json(historyIndexKey('anicka'))).toMatchObject({ days: ['2026-12-13'] });
  });

  it('needs the token, the site itself and a request it can read', async () => {
    const t = await token();
    expect((await acorns('nope', { id: 'req-0001-add', delta: 1 })).status).toBe(403);
    expect(
      (await acorns(t, { id: 'req-0001-add', delta: 1 }, NOW, { origin: 'https://evil.test' }))
        .status,
    ).toBe(403);
    for (const bad of [
      { id: 'req-0001-add', delta: 0 },
      { id: 'req-0001-add', delta: 1.5 },
      { id: 'req-0001-add', delta: 201 },
      { id: 'req-0001-add', delta: 1, note: 'x'.repeat(61) },
    ])
      expect((await acorns(t, bad)).status, JSON.stringify(bad)).toBe(400);
    expect(bucket.json(walletKey('anicka'))).toBeUndefined();
  });
});
