import { readFileSync } from 'node:fs';
import type { Page, Request } from '@playwright/test';
import { parentAcorns, parseParentAcorns } from '../src/lib/economy/parent-acorns';
import { emptyWallet, type WalletFile } from '../src/lib/economy/wallet';
import { encodeBundle } from '../src/lib/progress/bundle';
import { MINIMAL_SETTINGS } from './fixtures';

/**
 * The parent view's fake API (e2e/app/parent.spec.ts): a child (playing in
 * grade 1, once in grade 2) with a few days played around December 2026 and
 * some items that go wrong. One history and one progress for the account.
 */

/** Wednesday 9 December 2026, noon (local time). */
export const NOON = new Date(2026, 11, 9, 12);
const at = (month: number, day: number, hour: number) =>
  new Date(Date.UTC(2026, month - 1, day, hour)).toISOString();

export const PROFILE = { login: 'anicka', name: 'Anička', avatar: '', pin: false };
export const loggedIn = (profile: object = PROFILE) => ({
  ...MINIMAL_SETTINGS,
  'hrave-uceni:account': JSON.stringify(profile),
});

const PROGRESS = {
  version: 1,
  updated: at(12, 8, 10),
  items: {
    'en:pen:cs-en': { l: 1, r: 1, w: 3, t: at(12, 8, 10) },
    'en:book:cs-en': { l: 4, r: 4, w: 0, t: at(12, 8, 10), k: at(12, 2, 10) },
    // Known, not seen for more than its review interval (7 days): due again.
    'en:bag:cs-en': { l: 4, r: 4, w: 0, t: at(11, 1, 10), k: at(10, 30, 10) },
    'math:15-9': { l: 1, r: 3, w: 6, t: at(12, 8, 10) },
    'math:14-8': { l: 3, r: 2, w: 1, t: at(12, 8, 10) },
    'math:3+4': { l: 4, r: 3, w: 0, t: at(12, 8, 10), k: at(12, 8, 10) },
  },
  best: {},
  recent: [],
  applied: [],
};

const game = (id: string, started: string, over: object = {}) => ({
  id,
  game: 'math:problems',
  grade: '1',
  started,
  finished: true,
  result: { correct: 1, total: 1, mode: 'score' },
  seconds: 60,
  answers: [{ item: 'math:3+4', right: true, at: started }],
  practised: [],
  batches: [`batch-${id}`],
  ...over,
});

const DAYS: Record<string, object | string> = {
  '2026-10-05': { version: 1, day: '2026-10-05', games: [game('game-oct', at(10, 5, 9))] },
  '2026-11-20': { version: 1, day: '2026-11-20', games: [game('game-nov', at(11, 20, 9))] },
  // A broken hand edit: only this day says so.
  '2026-11-25': '{ broken',
  '2026-12-01': { version: 1, day: '2026-12-01', games: [game('game-dec1', at(12, 1, 9))] },
  '2026-12-08': {
    version: 1,
    day: '2026-12-08',
    games: [
      game('game-quiz', at(12, 8, 9), {
        game: 'english:quiz',
        variant: 'unit1',
        result: { correct: 2, total: 3, mode: 'score' },
        seconds: 65,
        answers: [
          { item: 'en:pen:cs-en', right: false, at: at(12, 8, 9), g: 'pencil' },
          { item: 'en:book:cs-en', right: true, at: at(12, 8, 9) },
        ],
      }),
      game('game-math', at(12, 8, 10), {
        seconds: 120,
        answers: [{ item: 'math:15-9', right: false, at: at(12, 8, 10), g: '7' }],
      }),
    ],
  },
};

/**
 * A heavy list for "Co nejde": `count` English items of grade 1 at "nejde
 * mi" (the words in content order, directions taken in turn) and 20 math
 * facts, over the small progress.
 */
export function manyStruggles(count = 60): Record<string, object> {
  const content = JSON.parse(
    readFileSync(new URL('../static/content/grade-1/english/words.json', import.meta.url), 'utf8'),
  ) as { words: { id: string }[] }[];
  const ids = [...new Set(content.flatMap((c) => c.words.map((w) => w.id)))];
  const directions = ['cs-en', 'en-cs', 'say'];
  const items: Record<string, object> = {};
  for (let i = 0; i < count; i++)
    items[`en:${ids[i % ids.length]}:${directions[Math.floor(i / ids.length) % 3]}`] = {
      l: 1,
      r: i % 4,
      w: 1 + (i % 5),
      t: at(12, 1 + (i % 8), 9),
    };
  for (let i = 0; i < 20; i++)
    items[`math:${11 + i}-${3 + (i % 7)}`] = { l: 1, r: 1, w: 2, t: at(12, 8, 9) };
  return items;
}

export interface FakeOptions {
  /** More items in progress.json (`manyStruggles()`). */
  items?: Record<string, object>;
  /** More history days (by UTC day), over the usual ones. */
  days?: Record<string, object>;
  /** Items the API leaves out of a change (answered null, as with a full file). */
  notStored?: string[];
  /** The account's acorns: the app start answers a wallet (none: no wallet in the answer). */
  acorns?: number;
}

/** A wallet with `acorns` (nest.json as the API answers it). */
export const walletWith = (acorns: number, over: Partial<WalletFile> = {}): WalletFile => ({
  ...emptyWallet(new Date(NOON).toISOString()),
  acorns,
  ...over,
});

export interface FakeApi {
  requests: Request[];
  calls(): string[];
}

/** /api/ as the Functions answer it; `pin` is the account's PIN (none: the step). */
export async function fakeParentApi(
  page: Page,
  pin: string | null = null,
  options: FakeOptions = {},
): Promise<FakeApi> {
  const requests: Request[] = [];
  const progress = { ...PROGRESS, items: { ...PROGRESS.items, ...options.items } };
  const days: Record<string, object | string> = { ...DAYS, ...options.days };
  const TOKEN = 'parent-token';
  let wallet = options.acorns === undefined ? null : walletWith(options.acorns);
  await page.route('**/api/**', async (route) => {
    const request = route.request();
    requests.push(request);
    const url = new URL(request.url());
    const path = url.pathname;
    const fail = (status: number, error: string) =>
      route.fulfill({ status, contentType: 'application/json', body: JSON.stringify({ error }) });
    if (path === '/api/progress')
      return route.fulfill({
        json: {
          profile: { ...PROFILE, pin: pin !== null },
          progress,
          ...(wallet ? { wallet } : {}),
        },
      });
    if (path === '/api/parent/unlock') {
      const body = request.postDataJSON() as { pin?: string };
      if (pin !== null && body.pin === undefined) return fail(403, 'pin');
      if (pin !== null && body.pin !== pin) return fail(403, 'wrong-pin');
      return route.fulfill({
        json: { token: TOKEN, expires: new Date(NOON.getTime() + 30 * 60_000).toISOString() },
      });
    }
    if (request.headers()['x-parent-token'] !== TOKEN) return fail(403, 'locked');
    if (path === '/api/parent') {
      const month = url.searchParams.get('month')!;
      const parts = [];
      if (url.searchParams.get('progress') === '1')
        parts.push({ name: 'progress', text: JSON.stringify(progress) });
      for (const [day, file] of Object.entries(days))
        if (day.startsWith(month))
          parts.push({ name: day, text: typeof file === 'string' ? file : JSON.stringify(file) });
      const body = encodeBundle(
        { version: 1, month, days: Object.keys(days).sort() },
        parts.map((p) => ({ name: p.name, data: new TextEncoder().encode(p.text) })),
      );
      return route.fulfill({ status: 200, contentType: 'text/plain', body: Buffer.from(body) });
    }
    if (path === '/api/parent/items') {
      const { items, action } = request.postDataJSON() as { items: string[]; action: string };
      const stamp = new Date(NOON).toISOString();
      return route.fulfill({
        json: {
          actions: items.map((item) => ({ item, action, at: stamp })),
          items: Object.fromEntries(
            items.map((item) => [
              item,
              action === 'reset' || options.notStored?.includes(item)
                ? null
                : { l: 4, r: 1, w: 3, t: stamp, k: stamp },
            ]),
          ),
        },
      });
    }
    if (path === '/api/parent/acorns') {
      const req = parseParentAcorns(request.postDataJSON());
      if (!req) return fail(400, 'bad-request');
      const done = parentAcorns(wallet ?? walletWith(0), req, NOON.getTime());
      wallet = done.wallet;
      return route.fulfill({ json: { wallet, n: done.entry?.n ?? 0 } });
    }
    return route.fulfill({ status: 404, body: '' });
  });
  return {
    requests,
    calls: () =>
      requests.map((r) => {
        const u = new URL(r.url());
        return `${r.method()} ${u.pathname}${u.search}`;
      }),
  };
}
