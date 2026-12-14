import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { r2Store, type R2Like } from '../../../functions/_lib/r2-store.js';
import { fsStore } from '../../../server/fs-store.js';
import type { Context } from '../../../server/core/http.js';
import { MemoryStore } from '../../../server/core/memory-store.js';
import { hashPassword } from '../../../server/core/password.js';
import { handle } from '../../../server/core/router.js';
import { readBytes, readFile, updateFile, type Store } from '../../../server/core/store.js';
import { progressKey, userKey, usersKey } from '../../../src/lib/progress/files.js';
import { devStore } from '../../../src/lib/dev/store.js';
import { createStorage } from '../../../src/lib/state/storage.js';

/**
 * One contract for every store (server/core/store.ts), run against each
 * adapter: the memory store of the tests, the folder store of our own
 * server (a temporary folder) and R2 through Miniflare's local R2 (the
 * binding Pages gives the API). A new store adds a line to STORES.
 */
let mf: Miniflare;
const dirs: string[] = [];

beforeAll(async () => {
  mf = new Miniflare(
    convertV4MiniflareOptions({
      modules: true,
      script: 'export default { fetch: () => new Response("") }',
      r2Buckets: ['DATA'],
      compatibilityDate: '2026-12-01',
    }),
  );
  await mf.ready;
}, 30_000);

afterAll(async () => {
  await mf?.dispose();
  for (const dir of dirs) await rm(dir, { recursive: true, force: true });
});

let r2Count = 0;
const STORES: [string, () => Promise<Store>][] = [
  ['memory', async () => new MemoryStore()],
  [
    'folder',
    async () => {
      const dir = await mkdtemp(join(tmpdir(), 'hrave-uceni-store-'));
      dirs.push(dir);
      return fsStore(dir);
    },
  ],
  // The dev account's store (pnpm dev only), here over memory instead of localStorage.
  ['dev (browser storage)', async () => devStore(createStorage(() => null))],
  [
    'R2 (Miniflare)',
    async () => {
      // A fresh prefix per test: the local bucket lives as long as Miniflare.
      const prefix = `t${++r2Count}/`;
      const bucket = await mf.getR2Bucket('DATA');
      const inner = r2Store(bucket as unknown as R2Like);
      return {
        read: (k) => inner.read(prefix + k),
        write: (k, t, c) => inner.write(prefix + k, t, c),
        delete: (k) => inner.delete(prefix + k),
        readStream: (k) => inner.readStream!(prefix + k),
        list: async (p) => (await inner.list!(prefix + p)).map((k) => k.slice(prefix.length)),
      };
    },
  ],
];

describe.each(STORES)('%s store', (_, make) => {
  let store: Store;
  beforeEach(async () => {
    store = await make();
  });

  it('reads nothing for an absent key', async () => {
    expect(await store.read('users/nikdo/user.json')).toBeNull();
  });

  it('writes and reads text with a version', async () => {
    const version = await store.write('users/a/user.json', '{"n":1}\n');
    expect(typeof version).toBe('string');
    expect(await store.read('users/a/user.json')).toEqual({ text: '{"n":1}\n', version });
  });

  it('"if absent" writes only a new key', async () => {
    expect(await store.write('x.json', '1', { ifAbsent: true })).not.toBeNull();
    expect(await store.write('x.json', '2', { ifAbsent: true })).toBeNull();
    expect((await store.read('x.json'))?.text).toBe('1');
  });

  it('"if version" writes only over that version', async () => {
    const first = (await store.write('x.json', '1'))!;
    const second = await store.write('x.json', '2', { ifVersion: first });
    expect(second).not.toBeNull();
    // Another writer came first: the stale version loses, nothing changes.
    expect(await store.write('x.json', '3', { ifVersion: first })).toBeNull();
    expect((await store.read('x.json'))?.text).toBe('2');
    expect(await store.write('absent.json', '1', { ifVersion: first })).toBeNull();
  });

  it('deletes, also an absent key', async () => {
    await store.write('x.json', '1');
    await store.delete('x.json');
    expect(await store.read('x.json')).toBeNull();
    await store.delete('x.json');
  });

  it('gives the bytes with their count (its stream or the text encoded)', async () => {
    const text = '{"name":"Anička"}\n';
    await store.write('u.json', text);
    const bytes = (await readBytes(store, 'u.json'))!;
    expect(bytes.size).toBe(new TextEncoder().encode(text).byteLength);
    expect(await new Response(bytes.body).text()).toBe(text);
    expect(await readBytes(store, 'absent.json')).toBeNull();
  });

  it('lists keys under a prefix, when it can', async () => {
    if (!store.list) return;
    await store.write('users/a/user.json', '1');
    await store.write('users/a/history/2026-12-13.json', '1');
    await store.write('users/b/user.json', '1');
    expect(await store.list('users/a/')).toEqual([
      'users/a/history/2026-12-13.json',
      'users/a/user.json',
    ]);
  });

  it('parallel updates each land once (conditional writes, retried)', async () => {
    const parse = (v: unknown) => v as { n: number };
    await Promise.all(
      [1, 2, 3].map(() =>
        updateFile(
          store,
          'count.json',
          parse,
          () => ({ n: 0 }),
          (v) => ({ n: v.n + 1 }),
        ),
      ),
    );
    expect((await readFile(store, 'count.json', parse))?.value.n).toBe(3);
  });

  it('serves the API: log in, store a game, load the progress', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const now = Date.parse('2026-12-13T10:00:00.000Z');
    const origin = 'https://hrave-uceni.test';
    await store.write(
      usersKey,
      JSON.stringify({ version: 1, users: { anicka: { folder: 'anicka', active: true } } }),
    );
    await store.write(
      userKey('anicka'),
      JSON.stringify({
        version: 1,
        login: 'anicka',
        name: 'Anička',
        avatar: '',
        created: '2026-12-01T00:00:00.000Z',
        password: await hashPassword('tajne-heslo'),
        pin: null,
        sessionVersion: 1,
        failedLogins: 0,
        lastAttempt: null,
      }),
    );
    const ctx: Context = { store, secrets: { sessionKey: 'k' }, now, log: console };
    const post = (path: string, body: unknown, cookie = '') =>
      handle(
        new Request(`${origin}${path}`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', origin, cookie },
          body: JSON.stringify(body),
        }),
        ctx,
      );
    const login = await post('/api/login', { login: 'anicka', password: 'tajne-heslo' });
    expect(login.status).toBe(200);
    const cookie = login.headers.get('set-cookie')!.split(';')[0];
    const stored = await post(
      '/api/results',
      {
        version: 1,
        id: 'batch-0001',
        games: [
          {
            id: 'game-0001',
            game: 'math:problems',
            grade: '2',
            started: '2026-12-13T09:50:00.000Z',
            finished: true,
            result: { correct: 1, total: 1, mode: 'score' },
            seconds: 30,
            answers: [{ item: 'math:7+8', right: true, at: '2026-12-13T09:50:10.000Z' }],
            practised: [],
          },
        ],
      },
      cookie,
    );
    expect(((await stored.json()) as { applied: string[] }).applied).toEqual(['batch-0001']);
    const progress = await handle(
      new Request(`${origin}/api/progress`, { headers: { cookie } }),
      ctx,
    );
    const body = (await progress.json()) as { progress: { items: object } };
    expect(body.progress.items).toEqual({
      'math:7+8': { l: 2, r: 1, w: 0, t: '2026-12-13T09:50:10.000Z' },
    });
    expect((await store.read(progressKey('anicka')))?.text).toContain('"math:7+8"');
    // F6: the game's acorn in the wallet (nest.json), spent in the shop with a conditional write.
    const bought = await post(
      '/api/shop',
      {
        id: 'buy-0000001',
        kind: 'seed',
        tz: 60,
        grade: '2',
        seed: 'carrot',
        area: 'flowerbed',
        col: 0,
        row: 0,
      },
      cookie,
    );
    expect(bought.status).toBe(200);
    const wallet = (await bought.json()) as { wallet: { acorns: number } };
    expect(wallet.wallet.acorns).toBeGreaterThanOrEqual(0);
    expect((await store.read('users/anicka/nest.json'))?.text).toContain('"seed":"carrot"');
  });
});

describe('the folder store', () => {
  it('leaves no temporary file behind and refuses keys outside its folder', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'hrave-uceni-store-'));
    dirs.push(dir);
    const store = fsStore(dir);
    await Promise.all(Array.from({ length: 5 }, (_, i) => store.write('a/x.json', String(i))));
    expect(await readdir(join(dir, 'a'))).toEqual(['x.json']);
    await expect(store.write('../evil.json', '1')).rejects.toThrow('not a store key');
    await expect(store.read('/etc/passwd')).rejects.toThrow('not a store key');
  });
});

describe('the router', () => {
  const ctx = (): Context => ({
    store: new MemoryStore(),
    secrets: { sessionKey: 'k' },
    now: 0,
    log: console,
  });

  it('answers 404 for no route and 405 for another method', async () => {
    const res = await handle(new Request('https://x.test/api/nothing'), ctx());
    expect(res.status).toBe(404);
    const wrong = await handle(new Request('https://x.test/api/results'), ctx());
    expect(wrong.status).toBe(405);
    expect(wrong.headers.get('allow')).toBe('POST');
  });
});
