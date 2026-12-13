import type { Page, Request } from '@playwright/test';
import { MINIMAL_SETTINGS } from './fixtures';

/**
 * A fake accounts API (Playwright `route`) for the account specs: a child of
 * grade 1 (`PROFILE`, `LOGGED_IN` storage) whose progress the app start
 * loads, results answered as stored. It counts the requests.
 */

export const PROFILE = { login: 'anicka', name: 'Anička', avatar: '', grade: '1' };
export const PROGRESS = {
  version: 1,
  grade: '1',
  updated: '2026-12-13T10:00:00.000Z',
  items: {},
  best: {},
  applied: [],
};
export const LOGGED_IN = { ...MINIMAL_SETTINGS, 'hrave-uceni:account': JSON.stringify(PROFILE) };

export interface FakeApi {
  requests: Request[];
  /** Paths and methods, in order ("POST /api/results"). */
  calls(): string[];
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
): Promise<FakeApi> {
  const requests: Request[] = [];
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
    if (path.startsWith('/api/progress/')) return route.fulfill({ json: { profile, progress } });
    if (path === '/api/results') {
      const { id } = JSON.parse(request.postData() ?? '{}') as { id?: string };
      return route.fulfill({ json: { applied: [id] } });
    }
    return route.fulfill({ status: 404, body: '' });
  });
  return {
    requests,
    calls: () => requests.map((r) => `${r.method()} ${new URL(r.url()).pathname}`),
  };
}
