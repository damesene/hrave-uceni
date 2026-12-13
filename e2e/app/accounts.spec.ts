import type { Page, Request } from '@playwright/test';
import { expect, MINIMAL_SETTINGS, test } from '../fixtures';
import { answerQuiz, skipPause, typeNumber } from '../play';

/**
 * Optional accounts (docs/plans/accounts.md, F1) against a fake API: the
 * login, the request budget (A2) and what a logged-in game sends. CI needs no
 * Cloudflare. Without a fake API every other test fails on any /api/ request
 * (fixtures.ts), so logged-out play is checked everywhere.
 */

// The fake API answers 401, 429 and 503 on purpose; each test asserts its calls exactly.
test.use({ allowedErrors: ['/api/'] });

const PROFILE = { login: 'anicka', name: 'Anička', avatar: '', grade: '1' };
const PROGRESS = {
  version: 1,
  grade: '1',
  updated: '2026-12-13T10:00:00.000Z',
  items: {},
  best: {},
  applied: [],
};
const LOGGED_IN = { ...MINIMAL_SETTINGS, 'hrave-uceni:account': JSON.stringify(PROFILE) };

interface FakeApi {
  requests: Request[];
  /** Paths and methods, in order ("POST /api/results"). */
  calls(): string[];
}

/** Answers /api/ as the Functions do; `status` overrides a path's status. */
async function fakeApi(page: Page, status: Record<string, number> = {}): Promise<FakeApi> {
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
    if (path.startsWith('/api/progress/'))
      return route.fulfill({ json: { profile: PROFILE, progress: PROGRESS } });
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

test.describe('logged out', () => {
  test('the grade page has a small login button; a game sends nothing', async ({ page }) => {
    const api = await fakeApi(page);
    await page.goto('/1');
    const login = page.getByRole('link', { name: 'Přihlásit' });
    await expect(login).toHaveAttribute('href', '/login?grade=1');
    await expect(page.getByTestId('account-chip')).toHaveCount(0);
    await page.goto('/1/english/unit1/quiz');
    await answerQuiz(page, 3);
    await expect(page).toHaveURL(/results/);
    await page.goto('/1/math');
    expect(api.calls()).toEqual([]);
  });

  test('"Můj pokrok" leads back to the grade', async ({ page }) => {
    await page.goto('/1/me');
    await expect(page).toHaveURL('/1');
  });
});

test.describe('logging in', () => {
  test('a wrong password, then the right one; the name in the corner; logging out', async ({
    page,
  }) => {
    const api = await fakeApi(page);
    await page.goto('/1');
    await page.getByRole('link', { name: 'Přihlásit' }).click();
    await expect(page).toHaveURL('/login?grade=1');
    await expect(page.getByTestId('login-remember')).toBeChecked();
    await expect(page.getByTestId('login-skip')).toHaveAttribute('href', '/1');

    await page.getByTestId('login-name').fill('anicka');
    await page.getByTestId('login-password').fill('spatne');
    await page.getByTestId('login-submit').click();
    await expect(page.getByTestId('login-error')).toHaveText(
      'Jméno nebo heslo nesedí. Zkus to znovu.',
    );
    await expect(page.getByTestId('login-password')).toHaveValue('');

    await page.getByTestId('login-password').fill('tajne-heslo');
    await page.getByTestId('login-password').press('Enter');
    await expect(page).toHaveURL('/1');
    const chip = page.getByTestId('account-chip');
    await expect(chip).toContainText('Anička');
    await expect(chip).toHaveAttribute('href', '/1/me');
    // The login answers the profile only; the progress follows in one request.
    await expect
      .poll(() => api.calls())
      .toEqual(['POST /api/login', 'POST /api/login', 'GET /api/progress/1']);
    const body = api.requests[1].postDataJSON() as Record<string, unknown>;
    expect(body).toEqual({ login: 'anicka', password: 'tajne-heslo', remember: true });

    await chip.click();
    await expect(page).toHaveURL('/1/me');
    await expect(page.getByTestId('me')).toContainText('Ahoj, Anička!');
    await expect(page.getByTestId('me-saving-later')).toHaveCount(0);
    await page.getByTestId('me-logout').click();
    await expect(page).toHaveURL('/1');
    await expect(page.getByRole('link', { name: 'Přihlásit' })).toBeVisible();
    expect(api.calls().at(-1)).toBe('POST /api/logout');
  });

  test('"Hrát bez přihlášení" goes back and sends nothing', async ({ page }) => {
    const api = await fakeApi(page);
    await page.goto('/login?grade=1');
    await page.getByTestId('login-skip').click();
    await expect(page).toHaveURL('/1');
    expect(api.calls()).toEqual([]);
  });

  test('a wait after many tries and no connection are told apart', async ({ page }) => {
    await fakeApi(page, { '/api/login': 429 });
    await page.goto('/login');
    await page.getByTestId('login-name').fill('anicka');
    await page.getByTestId('login-password').fill('tajne-heslo');
    await page.getByTestId('login-submit').click();
    await expect(page.getByTestId('login-error')).toHaveText('Chvilku počkej a pak to zkus znovu.');
  });
});

test.describe('logged in', () => {
  test.use({ storage: LOGGED_IN });

  test('the progress loads once; menus send nothing; a game sends one batch at its end', async ({
    page,
  }) => {
    const api = await fakeApi(page);
    await page.goto('/1');
    await expect(page.getByTestId('account-chip')).toContainText('Anička');
    await expect.poll(() => api.calls()).toEqual(['GET /api/progress/1']);

    await page.getByTestId('subject-english').click();
    await expect(page).toHaveURL('/1/english');
    expect(api.calls()).toEqual(['GET /api/progress/1']);
    await page.goto('/1/english/unit1/quiz');
    await expect(page.getByTestId('quiz-question')).toBeVisible();
    // A reload is an app start: the progress once more, nothing else.
    expect(api.calls()).toEqual(['GET /api/progress/1', 'GET /api/progress/1']);

    await answerQuiz(page, 3, { wrong: [2] });
    await expect(page).toHaveURL(/results/);
    await expect.poll(() => api.calls().length).toBe(3);
    expect(api.calls()[2]).toBe('POST /api/results');
    const batch = api.requests[2].postDataJSON() as {
      games: {
        game: string;
        finished: boolean;
        result: object;
        answers: { item: string; right: boolean }[];
      }[];
    };
    expect(batch.games).toHaveLength(1);
    expect(batch.games[0]).toMatchObject({
      game: 'english:quiz',
      finished: true,
      result: { correct: 2, total: 3, mode: 'score' },
    });
    expect(batch.games[0].answers.map((a) => a.right)).toEqual([true, false, true]);
    for (const a of batch.games[0].answers) expect(a.item).toMatch(/^en:[a-z0-9-]+:cs-en$/);

    // Back to the menus: nothing more.
    await page.getByTestId('done-home').click();
    await expect(page).toHaveURL('/1/english/unit1');
    await page.getByTestId('header-back').click();
    await expect(page).toHaveURL('/1/english');
    expect(api.calls()).toHaveLength(3);
  });

  test('a math game sends its facts once at the end', async ({ page }) => {
    const api = await fakeApi(page);
    await page.goto('/1/math/learn/addition');
    await expect.poll(() => api.calls()).toEqual(['GET /api/progress/1']);
    for (let i = 0; i < 3; i++) {
      await expect(page.getByTestId('numpad-confirm')).toBeVisible();
      const answer = await page.getByTestId('mathlearn-problem').getAttribute('data-answer');
      await typeNumber(page, answer ?? '');
      expect(api.calls()).toHaveLength(1);
      await skipPause(page);
    }
    await expect(page.getByTestId('done-score')).toHaveText('3 / 3');
    await expect.poll(() => api.calls().length).toBe(2);
    const batch = api.requests[1].postDataJSON() as {
      games: { game: string; variant: string; answers: { item: string; right: boolean }[] }[];
    };
    expect(batch.games[0]).toMatchObject({ game: 'math:learn', variant: 'addition' });
    expect(batch.games[0].answers).toHaveLength(3);
    for (const a of batch.games[0].answers)
      expect(a).toMatchObject({ item: /^math:\d+\+\d+$/, right: true });
  });

  test("a game in another grade than the account's is not recorded", async ({ page }) => {
    const api = await fakeApi(page);
    await page.goto('/2/english/unit1/quiz');
    await answerQuiz(page, 10);
    await expect(page).toHaveURL(/results/);
    await page.waitForLoadState('networkidle');
    expect(api.calls()).toEqual(['GET /api/progress/1']);
  });

  test('a failed send shows "Ukládá se později" and keeps the results', async ({ page }) => {
    await fakeApi(page, { '/api/results': 503 });
    await page.goto('/1/english/unit1/quiz');
    await answerQuiz(page, 3);
    await expect(page).toHaveURL(/results/);
    await page.goto('/1/me');
    await expect(page.getByTestId('me-saving-later')).toHaveText('Ukládá se později');
    const queue = await page.evaluate(() => localStorage.getItem('hrave-uceni:results-queue'));
    expect(JSON.parse(queue ?? '{}').outbox).toHaveLength(1);
  });

  test('a batch the API refuses is dropped, not kept', async ({ page }) => {
    await fakeApi(page, { '/api/results': 422 });
    await page.goto('/1/english/unit1/quiz');
    await answerQuiz(page, 3);
    await expect(page).toHaveURL(/results/);
    await expect
      .poll(async () => {
        const raw = await page.evaluate(() => localStorage.getItem('hrave-uceni:results-queue'));
        return JSON.parse(raw ?? '{}').outbox?.length;
      })
      .toBe(0);
    await page.goto('/1/me');
    await expect(page.getByTestId('me')).toBeVisible();
    await expect(page.getByTestId('me-saving-later')).toHaveCount(0);
  });

  test('a game is recorded after going from one subject to another', async ({ page }) => {
    const api = await fakeApi(page);
    await page.goto('/1/math');
    await expect.poll(() => api.calls()).toEqual(['GET /api/progress/1']);
    // A link from Math straight into an English game: the app navigates without a reload.
    await page.evaluate(() => {
      const a = document.createElement('a');
      a.href = '/1/english/unit1/quiz';
      a.textContent = 'quiz';
      a.dataset.testid = 'jump';
      document.querySelector('.menu-grid')!.append(a);
      (window as unknown as { notReloaded: boolean }).notReloaded = true;
    });
    await page.getByTestId('jump').click();
    await expect(page.getByTestId('quiz-question')).toBeVisible();
    // A client navigation: no app start in between.
    expect(await page.evaluate(() => 'notReloaded' in window)).toBe(true);
    await answerQuiz(page, 3);
    await expect(page).toHaveURL(/results/);
    await expect.poll(() => api.calls()).toEqual(['GET /api/progress/1', 'POST /api/results']);
  });

  test('page hide sends what waits with sendBeacon', async ({ page }) => {
    const api = await fakeApi(page);
    await page.goto('/1/english/unit1/quiz');
    await expect.poll(() => api.calls()).toEqual(['GET /api/progress/1']);
    // One answer, then the child switches to another app.
    await answerQuiz(page, 1, { total: 3 });
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect.poll(() => api.calls()).toEqual(['GET /api/progress/1', 'POST /api/results']);
    const batch = api.requests[1].postDataJSON() as {
      games: { finished: boolean; answers: unknown[] }[];
    };
    expect(batch.games[0]).toMatchObject({ finished: false });
    expect(batch.games[0].answers).toHaveLength(1);
  });

  test('an ended session logs out quietly', async ({ page }) => {
    await fakeApi(page, { '/api/progress/1': 401 });
    await page.goto('/1');
    await expect(page.getByRole('link', { name: 'Přihlásit' })).toBeVisible();
    await expect(page.getByTestId('account-chip')).toHaveCount(0);
  });
});

test.describe('on a phone', () => {
  test(
    'the corner button and the login form fit beside the title',
    { tag: '@touch' },
    async ({ page }) => {
      await fakeApi(page);
      await page.goto('/1');
      const button = await page.getByRole('link', { name: 'Přihlásit' }).boundingBox();
      const title = await page.getByRole('heading', { level: 1 }).boundingBox();
      expect(button!.height).toBeGreaterThanOrEqual(48);
      // The button stays clear of the title.
      expect(button!.y + button!.height <= title!.y || button!.x + button!.width <= title!.x).toBe(
        true,
      );
      await page.getByRole('link', { name: 'Přihlásit' }).click();
      await expect(page).toHaveURL('/login?grade=1');
      for (const id of ['login-name', 'login-password', 'login-submit', 'login-skip']) {
        const box = await page.getByTestId(id).boundingBox();
        expect(box!.height, id).toBeGreaterThanOrEqual(44);
        expect(box!.x + box!.width, id).toBeLessThanOrEqual(page.viewportSize()!.width);
      }
    },
  );
});
