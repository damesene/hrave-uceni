import type { Page, Request } from '@playwright/test';
import { encodeBundle } from '../src/lib/progress/bundle';
import { MINIMAL_SETTINGS } from './fixtures';

/**
 * The parent view's fake API (e2e/app/parent.spec.ts): a child of grade 1
 * with a few days played around December 2026 and some items that go wrong.
 */

/** Wednesday 9 December 2026, noon (local time). */
export const NOON = new Date(2026, 11, 9, 12);
const at = (month: number, day: number, hour: number) =>
  new Date(Date.UTC(2026, month - 1, day, hour)).toISOString();

export const PROFILE = { login: 'anicka', name: 'Anička', avatar: '', grade: '1', pin: false };
export const loggedIn = (profile: object = PROFILE) => ({
  ...MINIMAL_SETTINGS,
  'hrave-uceni:account': JSON.stringify(profile),
});

const PROGRESS = {
  version: 1,
  grade: '1',
  updated: at(12, 8, 10),
  items: {
    'en:pen:cs-en': { l: 1, r: 1, w: 3, t: at(12, 8, 10) },
    'en:book:cs-en': { l: 4, r: 4, w: 0, t: at(12, 8, 10), k: at(12, 2, 10) },
    // Known, not seen for more than 14 days: due again.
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

export interface FakeApi {
  requests: Request[];
  calls(): string[];
}

/** /api/ as the Functions answer it; `pin` is the account's PIN (none: the step). */
export async function fakeParentApi(page: Page, pin: string | null = null): Promise<FakeApi> {
  const requests: Request[] = [];
  const TOKEN = 'parent-token';
  await page.route('**/api/**', async (route) => {
    const request = route.request();
    requests.push(request);
    const url = new URL(request.url());
    const path = url.pathname;
    const fail = (status: number, error: string) =>
      route.fulfill({ status, contentType: 'application/json', body: JSON.stringify({ error }) });
    if (path.startsWith('/api/progress/'))
      return route.fulfill({
        json: { profile: { ...PROFILE, pin: pin !== null }, progress: PROGRESS },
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
    if (path === '/api/parent/1') {
      const month = url.searchParams.get('month')!;
      const parts = [];
      if (url.searchParams.get('progress') === '1')
        parts.push({ name: 'progress', text: JSON.stringify(PROGRESS) });
      for (const [day, file] of Object.entries(DAYS))
        if (day.startsWith(month))
          parts.push({ name: day, text: typeof file === 'string' ? file : JSON.stringify(file) });
      const body = encodeBundle(
        { version: 1, month, days: Object.keys(DAYS) },
        parts.map((p) => ({ name: p.name, data: new TextEncoder().encode(p.text) })),
      );
      return route.fulfill({ status: 200, contentType: 'text/plain', body: Buffer.from(body) });
    }
    if (path === '/api/parent/1/item') {
      const { item, action } = request.postDataJSON() as { item: string; action: string };
      const stamp = new Date(NOON).toISOString();
      return route.fulfill({
        json: {
          action: { item, action, at: stamp },
          item: action === 'reset' ? null : { l: 4, r: 1, w: 3, t: stamp, k: stamp },
        },
      });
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
