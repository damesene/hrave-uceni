import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  FAILED_LOGINS_BEFORE_WAIT,
  FAILURES_FORGOTTEN_MS,
  LOGIN_WAIT_SECONDS,
  login,
  logout,
  progress,
  results,
} from '../../../server/core/accounts.js';
import type { Context } from '../../../server/core/http.js';
import { MemoryStore } from '../../../server/core/memory-store.js';
import { hashPassword } from '../../../server/core/password.js';
import { signSession } from '../../../server/core/session.js';
import { WRITE_TRIES, updateFile } from '../../../server/core/store.js';
import type { ResultsBatch } from '../../../src/lib/progress/batch.js';
import {
  historyIndexKey,
  historyKey,
  progressKey,
  userKey,
  usersKey,
  type UserFile,
} from '../../../src/lib/progress/files.js';

const NOW = Date.parse('2026-12-13T10:00:00.000Z');
const KEY = 'test-session-key';
let bucket: MemoryStore;
/** The context of a request at `now` (the store, the session key, the log). */
const at = (now: number, over: Partial<Context> = {}): Context => ({
  store: bucket,
  secrets: { sessionKey: KEY },
  now,
  log: console,
  ...over,
});

async function addUser(login: string, password: string, over: Partial<UserFile> = {}) {
  const user: UserFile = {
    version: 1,
    login,
    name: 'Anička',
    avatar: '',
    created: '2026-12-01T00:00:00.000Z',
    password: await hashPassword(password),
    pin: null,
    sessionVersion: 1,
    failedLogins: 0,
    lastAttempt: null,
    ...over,
  };
  const users = (bucket.json(usersKey) as { version: 1; users: object }) ?? {
    version: 1,
    users: {},
  };
  bucket.set(usersKey, {
    ...users,
    users: { ...users.users, [login]: { folder: login, active: true } },
  });
  bucket.set(userKey(login), user);
  return user;
}

const ORIGIN = 'https://hrave-uceni.test';
const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
  new Request(`${ORIGIN}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: ORIGIN, ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });

const cookieOf = (res: Response) => res.headers.get('set-cookie')?.split(';')[0] ?? '';

async function loggedIn(login = 'anicka'): Promise<string> {
  const res = await login_(login, 'tajne-heslo');
  expect(res.status).toBe(200);
  return cookieOf(res);
}
const login_ = (name: string, password: string, remember?: boolean, now = NOW) =>
  login(post('/api/login', { login: name, password, remember }), at(now), {});

const batch = (id = 'batch-0001'): ResultsBatch => ({
  version: 1,
  id,
  games: [
    {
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
    },
  ],
});

beforeEach(async () => {
  bucket = new MemoryStore();
  await addUser('anicka', 'tajne-heslo');
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('POST /api/login', () => {
  it('logs in with the right password and sets a signed, httpOnly cookie for 60 days', async () => {
    const res = await login_(' Anicka ', 'tajne-heslo');
    expect(res.status).toBe(200);
    // Only the profile: nothing heavier than needed.
    expect(await res.json()).toEqual({
      profile: { login: 'anicka', name: 'Anička', avatar: '', pin: false },
    });
    const cookie = res.headers.get('set-cookie')!;
    expect(cookie).toMatch(
      /^hu_session=[\w-]+\.[\w-]+; Path=\/api; HttpOnly; Secure; SameSite=Lax/,
    );
    expect(cookie).toContain(`Max-Age=${60 * 86400}`);
  });

  it('without "Zůstat přihlášený" the cookie ends with the browser', async () => {
    const res = await login_('anicka', 'tajne-heslo', false);
    expect(res.headers.get('set-cookie')).not.toContain('Max-Age');
  });

  it('refuses a wrong password, an unknown or inactive name alike', async () => {
    await addUser('pepa', 'heslo-pepy');
    const users = bucket.json(usersKey) as { users: Record<string, { active: boolean }> };
    users.users.pepa.active = false;
    bucket.set(usersKey, users);
    for (const [name, password] of [
      ['anicka', 'spatne'],
      ['nikdo', 'tajne-heslo'],
      ['pepa', 'heslo-pepy'],
      ['../x', 'tajne-heslo'],
    ]) {
      const res = await login_(name, password);
      expect(res.status).toBe(401);
      expect(res.headers.get('set-cookie')).toBeNull();
    }
  });

  it('waits 30 s after 5 failed logins, then lets the right password in and resets the count', async () => {
    for (let i = 0; i < FAILED_LOGINS_BEFORE_WAIT; i++)
      expect((await login_('anicka', 'spatne')).status).toBe(401);
    const user = bucket.json(userKey('anicka')) as UserFile;
    expect(user.failedLogins).toBe(5);
    const locked = await login_('anicka', 'tajne-heslo');
    expect(locked.status).toBe(429);
    expect(locked.headers.get('retry-after')).toBe(String(LOGIN_WAIT_SECONDS));
    const res = await login_('anicka', 'tajne-heslo', true, NOW + LOGIN_WAIT_SECONDS * 1000);
    expect(res.status).toBe(200);
    expect(bucket.json(userKey('anicka'))).toMatchObject({ failedLogins: 0, lastAttempt: null });
  });

  it('a wrong guess after the wait waits 30 s again, never longer', async () => {
    for (let i = 0; i < FAILED_LOGINS_BEFORE_WAIT; i++) await login_('anicka', 'spatne');
    const later = NOW + LOGIN_WAIT_SECONDS * 1000;
    expect((await login_('anicka', 'spatne', true, later)).status).toBe(401);
    const again = await login_('anicka', 'tajne-heslo', true, later + 1000);
    expect(again.status).toBe(429);
    expect(Number(again.headers.get('retry-after'))).toBeLessThanOrEqual(LOGIN_WAIT_SECONDS);
  });

  it('forgets failures after 15 minutes', async () => {
    for (let i = 0; i < FAILED_LOGINS_BEFORE_WAIT - 1; i++) await login_('anicka', 'spatne');
    const later = NOW + FAILURES_FORGOTTEN_MS;
    expect((await login_('anicka', 'spatne', true, later)).status).toBe(401);
    // Counted from 0 again: 1, not 5.
    expect((bucket.json(userKey('anicka')) as UserFile).failedLogins).toBe(1);
    expect((await login_('anicka', 'tajne-heslo', true, later + 1000)).status).toBe(200);
  });

  it('parallel guesses take turns: one derivation per claimed attempt', async () => {
    const tries = Array.from({ length: 20 }, () => login_('anicka', 'spatne'));
    const statuses = (await Promise.all(tries)).map((r) => r.status);
    const counted = (bucket.json(userKey('anicka')) as UserFile).failedLogins;
    // Every 401 was claimed (and counted) before its derivation; the rest waited.
    expect(statuses.filter((s) => s === 401)).toHaveLength(counted);
    expect(statuses.every((s) => s === 401 || s === 429)).toBe(true);
    expect(counted).toBeLessThan(20);
  });

  it('an unknown name answers like a wrong password and writes nothing', async () => {
    const before = bucket.writes;
    for (let i = 0; i < 8; i++) {
      const res = await login_('nikdo', 'spatne');
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual({ error: 'wrong' });
    }
    expect(bucket.writes).toBe(before);
  });

  it('refuses a login from another site', async () => {
    for (const origin of ['https://evil.test', '']) {
      const res = await login(
        post('/api/login', { login: 'anicka', password: 'tajne-heslo' }, { origin }),
        at(NOW),
        {},
      );
      expect(res.status).toBe(403);
    }
  });

  it('rejects requests that are not a login', async () => {
    for (const body of ['not json', '[]', '{"login":"anicka"}', 'x'.repeat(2000)])
      expect((await login(post('/api/login', body), at(NOW), {})).status).toBe(400);
  });

  it('refuses to log in without a session key', async () => {
    const res = await login(
      post('/api/login', { login: 'anicka', password: 'tajne-heslo' }),
      at(NOW, { secrets: { sessionKey: '' } }),
      {},
    );
    expect(res.status).toBe(500);
  });
});

describe('POST /api/logout', () => {
  it('clears the cookie', async () => {
    expect(
      (await logout(post('/api/logout', '', { origin: 'https://evil.test' }), at(NOW), {})).status,
    ).toBe(403);
    const res = await logout(post('/api/logout', ''), at(NOW), {});
    expect(res.status).toBe(204);
    expect(res.headers.get('set-cookie')).toContain('Max-Age=0');
  });
});

describe('GET /api/progress', () => {
  const get = (cookie: string, now = NOW) =>
    progress(
      new Request('https://hrave-uceni.test/api/progress', { headers: { cookie } }),
      at(now),
      {},
    );

  it('gives the profile and an empty progress to a new user', async () => {
    const res = await get(await loggedIn());
    expect(res.status).toBe(200);
    const body = (await res.json()) as { profile: { name: string }; progress: { items: object } };
    expect(body.profile.name).toBe('Anička');
    expect(body.progress).toMatchObject({ version: 1, items: {}, best: {} });
    expect(body.progress).not.toHaveProperty('grade');
    expect(body.profile).not.toHaveProperty('grade');
  });

  it('refuses a missing, forged, ended or older session', async () => {
    const cookie = await loggedIn();
    expect((await get('')).status).toBe(401);
    expect((await get(cookie.replace(/.$/, (c) => (c === 'A' ? 'B' : 'A')))).status).toBe(401);
    const forged = await signSession(
      { user: 'anicka', version: 1, expires: NOW + 1000 },
      'other-key',
    );
    expect((await get(`hu_session=${forged}`)).status).toBe(401);
    expect((await get(cookie, NOW + 61 * 86_400_000)).status).toBe(401);
    // "Log out everywhere": sessionVersion bumped in user.json.
    const user = bucket.json(userKey('anicka')) as UserFile;
    bucket.set(userKey('anicka'), { ...user, sessionVersion: 2 });
    expect((await get(cookie)).status).toBe(401);
  });

  it('answers 500 for a broken user file and logs it', async () => {
    const cookie = await loggedIn();
    bucket.set(progressKey('anicka'), '{ broken');
    expect((await get(cookie)).status).toBe(500);
    expect(console.error).toHaveBeenCalled();
  });
});

describe('POST /api/results', () => {
  const send = (cookie: string, body: unknown) =>
    results(post('/api/results', body, { cookie }), at(NOW), {});

  it("stores the games in the user's history and progress, best results under the game's grade", async () => {
    const res = await send(await loggedIn(), batch());
    expect(res.status).toBe(200);
    // Light: only the last batch ids, to confirm beacons.
    const answer = (await res.json()) as { applied: string[]; wallet: { acorns: number } };
    expect(answer.applied).toEqual(['batch-0001']);
    // F6: the wallet as stored, the finished game's acorn in it.
    expect(answer.wallet.acorns).toBeGreaterThan(0);
    const history = bucket.json(historyKey('anicka', '2026-12-13')) as { games: unknown[] };
    expect(history.games).toHaveLength(1);
    expect(bucket.json(historyIndexKey('anicka'))).toEqual({
      version: 1,
      days: ['2026-12-13'],
    });
    const stored = bucket.json(progressKey('anicka')) as { items: object; best: object };
    expect(Object.keys(stored.items)).toEqual(['en:jacket:cs-en', 'en:hat:cs-en']);
    expect(stored.best).toEqual({ '2': { 'english:quiz': expect.objectContaining({ stars: 1 }) } });
    // Readable for hand edits: indented, an item a line.
    const text = bucket.files.get(progressKey('anicka'))!.text;
    expect(text).toContain('\n  "version": 1');
    expect(text).toContain('"en:hat:cs-en": {"l":1,"r":0,"w":1,"t":');
  });

  it('takes a batch sent with sendBeacon (text/plain)', async () => {
    const cookie = await loggedIn();
    const res = await results(
      post('/api/results', batch(), { cookie, 'content-type': 'text/plain;charset=UTF-8' }),
      at(NOW),
      {},
    );
    expect(res.status).toBe(200);
  });

  it('stores a batch sent twice once', async () => {
    const cookie = await loggedIn();
    await send(cookie, batch());
    await send(cookie, batch());
    const history = bucket.json(historyKey('anicka', '2026-12-13')) as {
      games: { answers: unknown[] }[];
    };
    expect(history.games[0].answers).toHaveLength(2);
    const stored = bucket.json(progressKey('anicka')) as {
      items: Record<string, { r: number }>;
    };
    expect(stored.items['en:jacket:cs-en'].r).toBe(1);
  });

  it('takes the user from the cookie, never from the body', async () => {
    await addUser('pepa', 'heslo-pepy');
    const cookie = cookieOf(await login_('pepa', 'heslo-pepy'));
    expect((await send(cookie, { ...batch(), user: 'anicka' })).status).toBe(422);
    expect((await send(cookie, batch())).status).toBe(200);
    expect(bucket.files.has(progressKey('pepa'))).toBe(true);
    expect(bucket.files.has(progressKey('anicka'))).toBe(false);
  });

  it('stores games of every grade in one progress and history, each grade its own best', async () => {
    const cookie = await loggedIn();
    const b = batch();
    const two = { ...b.games[0], variant: 'unit1' };
    const one = {
      ...b.games[0],
      id: 'game-0002',
      grade: '1',
      variant: 'unit1',
      result: { correct: 2, total: 2, mode: 'score' as const },
    };
    expect((await send(cookie, { ...b, games: [two, one] })).status).toBe(200);
    const stored = bucket.json(progressKey('anicka')) as {
      items: Record<string, { r: number; w: number }>;
      best: Record<string, Record<string, { stars: number }>>;
    };
    expect(stored.best['2']['english:quiz:unit1'].stars).toBe(1);
    expect(stored.best['1']['english:quiz:unit1'].stars).toBe(3);
    // The same word in both grades: one item.
    expect(stored.items['en:jacket:cs-en']).toMatchObject({ r: 2 });
    const history = bucket.json(historyKey('anicka', '2026-12-13')) as {
      games: { grade: string }[];
    };
    expect(history.games.map((g) => g.grade).sort()).toEqual(['1', '2']);
  });

  it('refuses a game without a grade the app has', async () => {
    const cookie = await loggedIn();
    for (const grade of [undefined, '9', '../2']) {
      const b = batch();
      (b.games[0] as { grade?: string }).grade = grade;
      expect((await send(cookie, b)).status).toBe(422);
    }
    expect(bucket.files.has(progressKey('anicka'))).toBe(false);
  });

  it('refuses a logged-out request and an invalid batch', async () => {
    expect((await send('', batch())).status).toBe(401);
    const cookie = await loggedIn();
    const bad = batch();
    bad.games[0].answers[0].item = 'en:<script>:cs-en';
    expect((await send(cookie, bad)).status).toBe(422);
    expect((await send(cookie, 'x'.repeat(70_000))).status).toBe(422);
    expect(bucket.files.has(progressKey('anicka'))).toBe(false);
  });

  it('refuses results from another site', async () => {
    const cookie = await loggedIn();
    const res = await results(
      post('/api/results', batch(), { cookie, origin: 'https://evil.test' }),
      at(NOW),
      {},
    );
    expect(res.status).toBe(403);
  });

  it.each([
    ['3 days ahead', '2026-12-16T10:00:00.000Z'],
    ['in the year 2000', '2000-01-01T08:00:00.000Z'],
  ])('stores a batch from a device clock %s under the server time', async (_name, wrong) => {
    const cookie = await loggedIn();
    const b = batch();
    b.games[0].started = wrong;
    for (const a of b.games[0].answers) a.at = wrong;
    expect((await send(cookie, b)).status).toBe(200);
    expect(bucket.files.has(historyKey('anicka', '2026-12-13'))).toBe(true);
  });

  it('a new day goes into history/index.json once', async () => {
    const cookie = await loggedIn();
    await send(cookie, batch('batch-0001'));
    const writesBefore = bucket.writes;
    const second = batch('batch-0002');
    second.games[0].id = 'game-0002';
    await send(cookie, second);
    // The day file, progress.json and the wallet only: the index already has the day.
    expect(bucket.writes - writesBefore).toBe(3);
  });

  it('lists a day before writing it, so a send that failed half way leaves no day unlisted', async () => {
    const cookie = await loggedIn();
    bucket.beforeWrite = (key) => {
      if (key.includes('/history/2026-')) throw new Error('R2 down');
    };
    expect((await send(cookie, batch())).status).toBe(500);
    expect(bucket.json(historyIndexKey('anicka'))).toEqual({
      version: 1,
      days: ['2026-12-13'],
    });
    bucket.beforeWrite = null;
    // Sent again: stored, the index unchanged.
    expect((await send(cookie, batch())).status).toBe(200);
    expect(bucket.files.has(historyKey('anicka', '2026-12-13'))).toBe(true);
  });

  it('retries when another device wrote in between', async () => {
    const cookie = await loggedIn();
    await send(cookie, batch('batch-0001'));
    let raced = false;
    bucket.beforeWrite = (key) => {
      if (raced || !key.endsWith('progress.json')) return;
      raced = true;
      // Another device stores its batch first.
      const other = bucket.json(key) as { applied: string[] };
      bucket.set(key, { ...other, applied: [...other.applied, 'batch-other'] });
    };
    const second = batch('batch-0002');
    second.games[0].id = 'game-0002';
    expect((await send(cookie, second)).status).toBe(200);
    const stored = bucket.json(progressKey('anicka')) as { applied: string[] };
    expect(stored.applied).toEqual(['batch-0001', 'batch-other', 'batch-0002']);
  });
});

describe('updateFile', () => {
  it('gives up after a few tries when another writer always wins', async () => {
    const b = new MemoryStore();
    b.set('x.json', { n: 0 });
    b.beforeWrite = () => b.set('x.json', { n: 0 });
    await expect(
      updateFile(
        b,
        'x.json',
        (v) => v as { n: number },
        () => ({ n: 0 }),
        (v) => ({ n: v.n + 1 }),
      ),
    ).rejects.toThrow('write conflict');
    expect(b.writes).toBe(WRITE_TRIES);
  });
});
