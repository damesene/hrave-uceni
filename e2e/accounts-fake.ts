import type { Page, Request } from '@playwright/test';
import { dailyChallenges, type Challenge } from '../src/lib/economy/challenges';
import { deviceOffset, localDayAt } from '../src/lib/economy/days';
import { applyEarnings, earnBatch } from '../src/lib/economy/earn';
import { parsePurchase, purchase } from '../src/lib/economy/purchase';
import { PURCHASES } from '../src/lib/economy/purchases';
import { purchaseContext } from '../src/lib/economy/stats';
import { emptyWallet, type WalletFile } from '../src/lib/economy/wallet';
import { parseBatch } from '../src/lib/progress/batch';
import type { GameId } from '../src/lib/progress/batch';
import type { ProgressFile, RecentGame } from '../src/lib/progress/files';
import { MINIMAL_SETTINGS } from './fixtures';

/**
 * A fake accounts API (Playwright `route`) for the account specs: a child
 * (`PROFILE`, `LOGGED_IN` storage; the account has no grade) whose progress
 * and wallet the app start loads; results earn acorns and purchases are made
 * with the same pure code as the API (src/lib/economy), against the fake's own
 * state. It counts the requests.
 */

export const PROFILE = { login: 'anicka', name: 'Anička', avatar: '' };
export const PROGRESS = {
  version: 1,
  updated: '2026-12-13T10:00:00.000Z',
  items: {},
  best: {},
  applied: [],
};
export const LOGGED_IN = { ...MINIMAL_SETTINGS, 'hrave-uceni:account': JSON.stringify(PROFILE) };

/** A wallet with `acorns` (and anything else) for a test's start. */
export const wallet = (over: Partial<WalletFile> = {}): WalletFile => ({
  ...emptyWallet('2026-12-13T10:00:00.000Z'),
  ...over,
});

/** The child's challenges in `grade` on the local day of `now` (as the app and the API pick them). */
export const challengesAt = (now: number, grade = '1'): Challenge[] =>
  dailyChallenges(localDayAt(now, deviceOffset(new Date(now))), PROFILE.login, grade);

/** Games finished at `now` in `grade` as the progress records them (`recent`, F6 fields). */
export const finishedAt = (
  now: number,
  games: { g: GameId; r?: number; s?: number }[],
  grade = '1',
): RecentGame[] =>
  games.map((game, i) => ({
    id: `done-${i}`,
    g: game.g,
    gr: grade,
    at: new Date(now).toISOString(),
    n: game.r ?? 0,
    f: 1,
    r: game.r ?? 0,
    ...(game.s === undefined ? {} : { s: game.s }),
    z: deviceOffset(new Date(now)),
  }));

export interface FakeApi {
  requests: Request[];
  /** Paths and methods, in order ("POST /api/results"). */
  calls(): string[];
  /** The wallet as the fake stores it now. */
  wallet(): WalletFile;
}

export interface FakeOptions {
  /** The stored wallet (default: none yet, 0 acorns). */
  wallet?: WalletFile;
  /** The API's time (default the real one; a test with the page clock passes its own). */
  now?: () => number;
}

/**
 * Answers /api/ as the Functions do; `status` overrides a path's status,
 * `progress` and `profile` are what the app start loads.
 */
export async function fakeApi(
  page: Page,
  status: Record<string, number> = {},
  progress: object = PROGRESS,
  profile: object = PROFILE,
  options: FakeOptions = {},
): Promise<FakeApi> {
  const requests: Request[] = [];
  const clock = options.now ?? Date.now;
  let stored = structuredClone(progress) as ProgressFile;
  let purse = options.wallet ?? emptyWallet(new Date(clock()).toISOString());
  await page.route('**/api/**', async (route) => {
    const request = route.request();
    requests.push(request);
    const path = new URL(request.url()).pathname;
    const code = status[path] ?? 200;
    if (code !== 200)
      return route.fulfill({ status: code, contentType: 'application/json', body: '{}' });
    if (path === '/api/login') {
      const { password } = request.postDataJSON() as { password: string };
      if (password !== 'tajne-heslo')
        return route.fulfill({ status: 401, contentType: 'application/json', body: '{}' });
      return route.fulfill({ json: { profile: PROFILE } });
    }
    if (path === '/api/logout') return route.fulfill({ status: 204, body: '' });
    if (path === '/api/progress')
      // What the fake stored, as the API answers it (the start's `progress`, then the games).
      return route.fulfill({ json: { profile, progress: stored, wallet: purse } });
    if (path === '/api/results') {
      const batch = parseBatch(JSON.parse(request.postData() ?? '{}'), clock());
      if (!batch) return route.fulfill({ status: 400, body: '{}' });
      const now = clock();
      const { login } = PROFILE;
      const earned = earnBatch({ wallet: purse, progress: stored, batch, now, login });
      stored = earned.progress;
      const at = new Date(now).toISOString();
      purse = applyEarnings(purse, earned.entries, batch.id, at, batch.nest);
      return route.fulfill({ json: { applied: [batch.id], wallet: purse } });
    }
    if (path === '/api/shop') {
      const req = parsePurchase(request.postDataJSON());
      if (!req) return route.fulfill({ status: 400, body: '{}' });
      const now = clock();
      const done = purchase(
        PURCHASES,
        purse,
        req,
        purchaseContext(now, req.tz, req.grade, stored, purse),
      );
      if (!done.ok)
        return route.fulfill({ status: 409, json: { error: 'refused', ...done, wallet: purse } });
      purse = done.wallet;
      return route.fulfill({ json: { wallet: purse } });
    }
    return route.fulfill({ status: 404, body: '' });
  });
  return {
    requests,
    calls: () => requests.map((r) => `${r.method()} ${new URL(r.url()).pathname}`),
    wallet: () => purse,
  };
}
