import type { Locator, Page } from '@playwright/test';
import { fakeApi, LOGGED_IN, PROFILE, PROGRESS } from '../accounts-fake';
import { expect, gradeStorage, test } from '../fixtures';
import { answerQuiz, skipPause, solvePyramid, typeNumber } from '../play';

/**
 * Optional accounts (docs/plans/accounts.md, F1) against a fake API: the
 * login, the request budget (A2) and what a logged-in game sends. CI needs no
 * Cloudflare. Without a fake API every other test fails on any /api/ request
 * (fixtures.ts), so logged-out play is checked everywhere.
 */

/** `SEND_EVERY_MS` (src/lib/state/results-queue.ts): a game end sends at most this often. */
const SEND_EVERY_MS = 2 * 60_000;

/** Opens the menu top right (AppMenu); opening it makes no request. */
async function openMenu(page: Page) {
  await page.getByTestId('menu-button').click();
  await expect(page.getByTestId('app-menu')).toBeVisible();
}

// The fake API answers 401, 429 and 503 on purpose; each test asserts its calls exactly.
test.use({ allowedErrors: ['/api/'] });

test.describe('logged out', () => {
  test('the menu offers the login and the theme; a game sends nothing', async ({ page }) => {
    const api = await fakeApi(page);
    await page.goto('/1');
    await openMenu(page);
    const login = page.getByRole('menuitem', { name: 'Přihlásit' });
    await expect(login).toHaveAttribute('href', '/login?grade=1');
    await expect(page.getByRole('menuitem')).toHaveText([/Přihlásit/, /Téma/]);
    await expect(page.getByTestId('menu-profile')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('app-menu')).toHaveCount(0);
    await expect(page.getByTestId('menu-button')).toBeFocused();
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
    await openMenu(page);
    await page.getByRole('menuitem', { name: 'Přihlásit' }).click();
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
    // The button shows the child's avatar, here the initial (no avatar), instead of the person.
    await expect(page.getByTestId('menu-avatar')).toHaveText('A');
    await openMenu(page);
    await expect(page.getByTestId('menu-profile')).toContainText('Anička');
    await expect(page.getByRole('menuitem')).toHaveText([/Můj pokrok/, /Téma/, /Odhlásit/]);
    const me = page.getByRole('menuitem', { name: 'Můj pokrok' });
    await expect(me).toHaveAttribute('href', '/1/me');
    // The login answers the profile only; the progress follows in one request.
    await expect
      .poll(() => api.calls())
      .toEqual(['POST /api/login', 'POST /api/login', 'GET /api/progress']);
    const body = api.requests[1].postDataJSON() as Record<string, unknown>;
    expect(body).toEqual({ login: 'anicka', password: 'tajne-heslo', remember: true });

    await me.click();
    await expect(page).toHaveURL('/1/me');
    // A greeting without the name (the Czech vocative cannot be derived).
    await expect(page.getByTestId('me-bubble')).toContainText('Ahoj!');
    await expect(page.getByTestId('me')).not.toContainText('Anička');
    await expect(page.getByTestId('me-saving-later')).toHaveCount(0);
    // Logging out is in the menu only; from "Můj pokrok" it goes to the grade.
    await expect(page.getByTestId('me-logout')).toHaveCount(0);
    await openMenu(page);
    await page.getByRole('menuitem', { name: 'Odhlásit' }).click();
    await expect(page).toHaveURL('/1');
    await expect(page.getByTestId('menu-avatar')).toHaveCount(0);
    await openMenu(page);
    await expect(page.getByRole('menuitem', { name: 'Přihlásit' })).toBeVisible();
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
    await expect.poll(() => api.calls()).toEqual(['GET /api/progress']);
    // Opening the menu asks for nothing.
    await openMenu(page);
    await expect(page.getByTestId('menu-profile')).toContainText('Anička');
    await page.getByTestId('menu-backdrop').click();
    await expect(page.getByTestId('app-menu')).toHaveCount(0);
    expect(api.calls()).toEqual(['GET /api/progress']);

    await page.getByTestId('subject-english').click();
    await expect(page).toHaveURL('/1/english');
    expect(api.calls()).toEqual(['GET /api/progress']);
    await page.goto('/1/english/unit1/quiz');
    await expect(page.getByTestId('quiz-question')).toBeVisible();
    // A reload is an app start: the progress once more, nothing else.
    expect(api.calls()).toEqual(['GET /api/progress', 'GET /api/progress']);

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
    await expect.poll(() => api.calls()).toEqual(['GET /api/progress']);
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

  test.describe('in every grade (the account has none)', () => {
    test.use({ storage: { ...LOGGED_IN, ...gradeStorage('2', { 'en:max-game': '3' }) } });

    test('games of grade 1 and grade 2 are both recorded, each with its grade and its stars', async ({
      page,
    }) => {
      const api = await fakeApi(page);
      await page.goto('/1/english/unit1/quiz');
      await answerQuiz(page, 3);
      await expect(page).toHaveURL(/results/);
      await expect.poll(() => api.calls()).toEqual(['GET /api/progress', 'POST /api/results']);
      const first = api.requests[1].postDataJSON() as { games: { grade: string }[] };
      expect(first.games[0]).toMatchObject({ game: 'english:quiz', grade: '1', variant: 'unit1' });

      // The next send waits 2 minutes after the last one (A2).
      await page.clock.runFor(SEND_EVERY_MS);
      await page.goto('/2/english/unit1/quiz');
      await answerQuiz(page, 3, { wrong: [2] });
      await expect(page).toHaveURL(/results/);
      await expect
        .poll(() => api.calls())
        .toEqual([
          'GET /api/progress',
          'POST /api/results',
          'GET /api/progress',
          'POST /api/results',
        ]);
      const second = api.requests[3].postDataJSON() as { games: { grade: string }[] };
      expect(second.games[0]).toMatchObject({ game: 'english:quiz', grade: '2', variant: 'unit1' });

      // The same unit id in both grades, each grade its own best.
      await page.getByTestId('done-home').click();
      await expect(page).toHaveURL('/2/english/unit1');
      await expect(page.getByTestId('menu-quiz-stars')).toHaveAttribute('data-stars', '2');
      await page.goto('/1/english/unit1');
      await expect(page.getByTestId('menu-quiz-stars')).toHaveAttribute('data-stars', '3');
      expect(api.calls()).toHaveLength(5);
    });

    test('a fact learnt in grade 1 counts in grade 2; a word only where the grade has it', async ({
      page,
    }) => {
      const api = await fakeApi(page);
      await page.goto('/1/math/learn/addition');
      for (let i = 0; i < 3; i++) {
        await expect(page.getByTestId('numpad-confirm')).toBeVisible();
        const answer = await page.getByTestId('mathlearn-problem').getAttribute('data-answer');
        await typeNumber(page, answer ?? '');
        await skipPause(page);
      }
      await expect(page.getByTestId('done-stars')).toHaveAttribute('data-stars', '3');
      await expect.poll(() => api.calls()).toEqual(['GET /api/progress', 'POST /api/results']);
      const facts = new Set(
        (
          api.requests[1].postDataJSON() as { games: { answers: { item: string }[] }[] }
        ).games[0].answers.map((a) => a.item),
      ).size;
      // Grade 2's "Můj pokrok" (a client navigation: the progress shown as it is).
      await page.evaluate(() => {
        const a = document.createElement('a');
        a.href = '/2/me';
        a.textContent = 'me';
        a.dataset.testid = 'jump';
        document.body.append(a);
      });
      await page.getByTestId('jump').click();
      await expect(page).toHaveURL('/2/me');
      await expect(page.getByTestId('me-math-learning')).toHaveAttribute(
        'data-count',
        String(facts),
      );
      expect(api.calls()).toHaveLength(2);
    });

    test("a game ended before the start's progress came is sent after it, never lost", async ({
      page,
    }) => {
      const api = await fakeApi(page);
      // The start's progress, read before the game, answered only after it (a slow network).
      let release!: () => void;
      const held = new Promise<void>((r) => (release = r));
      await page.route('**/api/progress', async (route) => {
        await held;
        await route.fulfill({ json: { profile: PROFILE, progress: PROGRESS } });
      });
      await page.goto('/1/math/learn/addition');
      for (let i = 0; i < 3; i++) {
        await expect(page.getByTestId('numpad-confirm')).toBeVisible();
        const answer = await page.getByTestId('mathlearn-problem').getAttribute('data-answer');
        await typeNumber(page, answer ?? '');
        await skipPause(page);
      }
      await expect(page.getByTestId('done-stars')).toHaveAttribute('data-stars', '3');
      // The results wait for the progress (the fake's route counts only what reached it).
      expect(api.calls()).toEqual([]);
      release();
      await expect.poll(() => api.calls()).toEqual(['POST /api/results']);
      await page.evaluate(() => {
        const a = document.createElement('a');
        a.href = '/1/me';
        a.textContent = 'me';
        a.dataset.testid = 'jump';
        document.body.append(a);
      });
      await page.getByTestId('jump').click();
      await expect(page.getByTestId('me-math-learning')).toBeVisible();
    });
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
    await expect.poll(() => api.calls()).toEqual(['GET /api/progress']);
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
    await expect.poll(() => api.calls()).toEqual(['GET /api/progress', 'POST /api/results']);
  });

  test('page hide sends what waits with sendBeacon', async ({ page }) => {
    const api = await fakeApi(page);
    await page.goto('/1/english/unit1/quiz');
    await expect.poll(() => api.calls()).toEqual(['GET /api/progress']);
    // One answer, then the child switches to another app.
    await answerQuiz(page, 1, { total: 3 });
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect.poll(() => api.calls()).toEqual(['GET /api/progress', 'POST /api/results']);
    const batch = api.requests[1].postDataJSON() as {
      games: { finished: boolean; answers: unknown[] }[];
    };
    expect(batch.games[0]).toMatchObject({ finished: false });
    expect(batch.games[0].answers).toHaveLength(1);
  });

  test('an ended session logs out quietly', async ({ page }) => {
    await fakeApi(page, { '/api/progress': 401 });
    await page.goto('/1');
    await openMenu(page);
    await expect(page.getByRole('menuitem', { name: 'Přihlásit' })).toBeVisible();
    await expect(page.getByTestId('menu-profile')).toHaveCount(0);
  });

  test('logging out from the menu: the request, then the login item', async ({ page }) => {
    const api = await fakeApi(page);
    await page.goto('/1/math');
    await expect.poll(() => api.calls()).toEqual(['GET /api/progress']);
    await openMenu(page);
    await page.getByRole('menuitem', { name: 'Odhlásit' }).click();
    await expect.poll(() => api.calls().at(-1)).toBe('POST /api/logout');
    // Outside "Můj pokrok" the page stays.
    await expect(page).toHaveURL('/1/math');
    await openMenu(page);
    await expect(page.getByRole('menuitem', { name: 'Přihlásit' })).toHaveAttribute(
      'href',
      '/login?grade=1',
    );
  });

  test('logging out on "Můj pokrok" goes to the grade', async ({ page }) => {
    const api = await fakeApi(page);
    await page.goto('/1/me');
    await expect(page.getByTestId('me')).toBeVisible();
    await openMenu(page);
    await page.getByRole('menuitem', { name: 'Odhlásit' }).click();
    await expect(page).toHaveURL('/1');
    expect(api.calls().at(-1)).toBe('POST /api/logout');
  });
});

test.describe('the owl in the sky', () => {
  test.use({ storage: LOGGED_IN });
  test(
    'logged in, a tap on the owl opens "Můj pokrok"',
    { tag: '@touch' },
    async ({ page, hasTouch }) => {
      const api = await fakeApi(page);
      for (const url of ['/1', '/grades']) {
        await page.goto(url);
        const owl = page.getByRole('link', { name: 'Sova: Můj pokrok' });
        await (hasTouch ? owl.tap() : owl.click());
        await expect(page).toHaveURL('/1/me');
      }
      // Each start loads the progress; the taps themselves make no request.
      expect(api.calls()).toEqual(['GET /api/progress', 'GET /api/progress']);
    },
  );
});

test.describe('on a phone', () => {
  test(
    'the menu button, its menu and the login form fit',
    { tag: '@touch' },
    async ({ page, hasTouch }) => {
      const tap = (l: Locator) => (hasTouch ? l.tap() : l.click());
      await fakeApi(page);
      await page.goto('/1');
      const button = await page.getByTestId('menu-button').boundingBox();
      const title = await page.getByRole('heading', { level: 1 }).boundingBox();
      expect(button!.height).toBeGreaterThanOrEqual(48);
      // The button stays clear of the title.
      expect(button!.y + button!.height <= title!.y || button!.x + button!.width <= title!.x).toBe(
        true,
      );
      await tap(page.getByTestId('menu-button'));
      for (const item of await page.getByRole('menuitem').all()) {
        const box = await item.boundingBox();
        expect(box!.height).toBeGreaterThanOrEqual(48);
        expect(box!.x + box!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
      }
      await tap(page.getByRole('menuitem', { name: 'Přihlásit' }));
      await expect(page).toHaveURL('/login?grade=1');
      for (const id of ['login-name', 'login-password', 'login-submit', 'login-skip']) {
        const box = await page.getByTestId(id).boundingBox();
        expect(box!.height, id).toBeGreaterThanOrEqual(44);
        expect(box!.x + box!.width, id).toBeLessThanOrEqual(page.viewportSize()!.width);
      }
    },
  );
});

/** Every star row and words-known bar of the cards on the page (A11). */
const progressOnCards = (page: Page) =>
  page.locator('[data-testid$="-stars"], [data-testid$="-known"]');

test.describe('stars and "Můj pokrok" (F2)', () => {
  test('logged out: no stars or words known on any card', async ({ page }) => {
    const api = await fakeApi(page);
    for (const url of [
      '/1/english',
      '/1/english/unit1',
      '/1/math',
      '/1/math/learn',
      '/2/world/clock',
    ]) {
      await page.goto(url);
      await expect(page.locator('.menu-grid').first()).toBeVisible();
      await expect(progressOnCards(page), url).toHaveCount(0);
    }
    expect(api.calls()).toEqual([]);
  });

  test.describe('logged in', () => {
    test.use({ storage: LOGGED_IN });

    test('a game shows its stars on its card at once, with no request but its own', async ({
      page,
    }) => {
      const api = await fakeApi(page);
      await page.goto('/1/english/unit1');
      await expect.poll(() => api.calls()).toEqual(['GET /api/progress']);
      // Not played yet: three empty stars; Learn has no stars (its end shows none).
      await expect(page.getByTestId('menu-quiz-stars')).toHaveAttribute('data-stars', '0');
      await expect(page.getByTestId('menu-quiz-stars')).toHaveAttribute(
        'aria-label',
        'Nejlepší výsledek: 0 ze 3 hvězd',
      );
      await expect(page.getByTestId('menu-learn-stars')).toHaveCount(0);

      await page.getByTestId('menu-quiz').click();
      await answerQuiz(page, 3);
      await expect(page).toHaveURL(/results/);
      await expect(page.getByTestId('done-stars')).toHaveAttribute('data-stars', '3');
      await page.getByTestId('done-home').click();
      await expect(page).toHaveURL('/1/english/unit1');
      await expect(page.getByTestId('menu-quiz-stars')).toHaveAttribute('data-stars', '3');
      await expect(page.getByTestId('menu-quiz-stars').locator('svg.earned')).toHaveCount(3);
      await expect(page.getByTestId('menu-truefalse-stars')).toHaveAttribute('data-stars', '0');
      // Another unit has its own stars.
      await page.getByTestId('header-back').click();
      await page.locator('[data-category="unit2"]').click();
      await expect(page.getByTestId('menu-quiz-stars')).toHaveAttribute('data-stars', '0');
      expect(api.calls()).toEqual(['GET /api/progress', 'POST /api/results']);
      const batch = api.requests[1].postDataJSON() as { games: { variant: string }[] };
      expect(batch.games[0]).toMatchObject({ game: 'english:quiz', variant: 'unit1' });
    });

    test('a game whose send fails still shows its stars', async ({ page }) => {
      const api = await fakeApi(page, { '/api/results': 503 });
      await page.goto('/1/math/learn/addition');
      await expect.poll(() => api.calls()).toEqual(['GET /api/progress']);
      for (let i = 0; i < 3; i++) {
        await expect(page.getByTestId('numpad-confirm')).toBeVisible();
        const answer = await page.getByTestId('mathlearn-problem').getAttribute('data-answer');
        await typeNumber(page, answer ?? '');
        await skipPause(page);
      }
      await expect(page.getByTestId('done-stars')).toHaveAttribute('data-stars', '3');
      await page.getByTestId('done-home').click();
      await expect(page.getByTestId('menu-addition-stars')).toHaveAttribute('data-stars', '3');
      await expect(page.getByTestId('menu-subtraction-stars')).toHaveAttribute('data-stars', '0');
      await page.getByTestId('header-back').click();
      await expect(page).toHaveURL('/1/math');
      // The section shows the best of its variants.
      await expect(page.getByTestId('menu-learn-stars')).toHaveAttribute('data-stars', '3');
      await expect(page.getByTestId('menu-cauldron-stars')).toHaveAttribute('data-stars', '0');
      await expect(page.getByTestId('menu-pyramids-stars')).toHaveAttribute('data-stars', '0');
      expect(api.calls()).toEqual(['GET /api/progress', 'POST /api/results']);
      await expect(page.getByTestId('menu-learn-stars')).toHaveAttribute('data-stars', '3');
    });

    test('the Pyramid: its stars on the variant and the section card', async ({ page }) => {
      await page.addInitScript(() =>
        localStorage.setItem('hrave-uceni:grade-1:math:pyramid-count', '2'),
      );
      const api = await fakeApi(page);
      await page.goto('/1/math/pyramids');
      await expect.poll(() => api.calls()).toEqual(['GET /api/progress']);
      await expect(page.getByTestId('menu-addition-stars')).toHaveAttribute('data-stars', '0');
      await page.getByTestId('menu-addition').click();
      await solvePyramid(page, [0, 3]);
      await skipPause(page);
      await solvePyramid(page);
      // 12 cells, 2 mistakes: 83 %, silver, two stars.
      await expect(page.getByTestId('done-stars')).toHaveAttribute('data-stars', '2');
      await page.getByTestId('done-home').click();
      await expect(page).toHaveURL('/1/math/pyramids');
      await expect(page.getByTestId('menu-addition-stars')).toHaveAttribute('data-stars', '2');
      await expect(page.getByTestId('menu-subtraction-stars')).toHaveAttribute('data-stars', '0');
      await page.getByTestId('header-back').click();
      await expect(page.getByTestId('menu-pyramids-stars')).toHaveAttribute('data-stars', '2');
      expect(api.calls()).toEqual(['GET /api/progress', 'POST /api/results']);
      const batch = api.requests[1].postDataJSON() as {
        games: { game: string; variant: string; result: unknown }[];
      };
      expect(batch.games[0]).toMatchObject({
        game: 'math:pyramids',
        variant: 'addition',
        result: { correct: 10, total: 12, mode: 'score' },
      });
    });

    test('the custom selection has no stars (it changes)', async ({ page }) => {
      await page.addInitScript(() =>
        localStorage.setItem(
          'hrave-uceni:grade-1:custom-words',
          JSON.stringify(['pencil', 'book', 'bag']),
        ),
      );
      const api = await fakeApi(page);
      await page.goto('/1/english/custom');
      await expect(page.getByTestId('menu-quiz')).toBeVisible();
      await expect(progressOnCards(page)).toHaveCount(0);
      await expect.poll(() => api.calls()).toEqual(['GET /api/progress']);
    });

    test('another grade shows its own stars, none yet', async ({ page }) => {
      const api = await fakeApi(page);
      await page.goto('/2/english/unit1');
      await expect(page.locator('.menu-grid').first()).toBeVisible();
      await expect.poll(() => api.calls()).toEqual(['GET /api/progress']);
      await expect(page.getByTestId('menu-quiz-stars')).toHaveAttribute('data-stars', '0');
    });
  });

  test.describe('with progress', () => {
    test.use({ storage: LOGGED_IN });

    /** Wednesday 9 December 2026, noon (local time): the week began on Monday the 7th. */
    const NOON = new Date(2026, 11, 9, 12);
    const at = (day: number, hour: number) => new Date(2026, 11, day, hour).toISOString();
    const item = (l: number) => ({ l, r: 3, w: 1, t: at(9, 10) });
    const STORED = {
      ...PROGRESS,
      items: {
        'en:pencil:cs-en': item(4),
        'en:pencil:en-cs': item(4),
        'en:book:cs-en': item(4),
        // Known one way, learning the other: učím se.
        'en:bag:cs-en': item(4),
        'en:bag:en-cs': item(2),
        'en:pen:cs-en': item(1),
        // A grade 2 word: it counts in grade 2 only, where the word is.
        'en:jacket:cs-en': item(1),
        'math:3+4': item(4),
        'math:7-2': item(3),
        'clock:analog:to-words:quarter': item(2),
      },
      best: {
        '1': {
          'english:quiz:unit1': {
            correct: 7,
            total: 10,
            mode: 'score',
            stars: 2,
            at: at(8, 10),
          },
          'math:cauldron': { correct: 10, total: 10, mode: 'score', stars: 3, at: at(9, 10) },
        },
      },
      recent: [
        // Sunday, last week: not counted.
        { id: 'game-0001', g: 'english:quiz', gr: '1', at: at(6, 18), n: 10 },
        { id: 'game-0002', g: 'english:pexeso', gr: '1', at: at(8, 9), n: 8 },
        { id: 'game-0003', g: 'math:cauldron', gr: '1', at: at(9, 10), n: 5 },
        // Grade 2's game: not in grade 1's week, its owl or its stars.
        { id: 'game-0004', g: 'world:clock', gr: '2', at: at(9, 11), n: 4 },
      ],
    };

    test.beforeEach(async ({ page }) => {
      await page.clock.install({ time: NOON });
    });

    test('the cards show the stored progress', async ({ page }) => {
      const api = await fakeApi(page, {}, STORED);
      await page.goto('/1/english');
      const unit1 = page.locator('[data-category="unit1"]');
      await expect(unit1.getByTestId('menu-category-known')).toHaveText('umím 2 z 10');
      // A unit with no word known yet shows no bar.
      await expect(page.locator('[data-category="unit2"] [data-testid$="-known"]')).toHaveCount(0);
      await unit1.click();
      await expect(page.getByTestId('menu-quiz-stars')).toHaveAttribute('data-stars', '2');
      await page.goto('/1/math');
      await expect(page.getByTestId('menu-cauldron-stars')).toHaveAttribute('data-stars', '3');
      expect(api.calls()).toEqual(['GET /api/progress', 'GET /api/progress']);
    });

    test('"Můj pokrok": the owl at home, her line, words and stars per subject', async ({
      page,
    }) => {
      const api = await fakeApi(page, {}, STORED);
      await page.goto('/1');
      await openMenu(page);
      await page.getByRole('menuitem', { name: 'Můj pokrok' }).click();
      await expect(page).toHaveURL('/1/me');
      const me = page.getByTestId('me');
      await expect(page.getByTestId('me-bubble')).toContainText('Ahoj!');
      await expect(me).not.toContainText('Anička');
      // The owl at home in her round frame, nothing to tap.
      const owl = page.getByTestId('me-owl');
      await expect(owl.getByTestId('owl-guide')).toBeVisible();
      await expect(owl).toHaveAttribute('inert', '');
      await expect(owl.getByRole('button')).toHaveCount(0);
      const counts = async (subject: string) =>
        Promise.all(
          ['known', 'learning', 'struggling'].map((k) =>
            page.getByTestId(`me-${subject}-${k}`).getAttribute('data-count'),
          ),
        );
      expect(await counts('english')).toEqual(['2', '1', '1']);
      await expect(page.getByTestId('me-english-known')).toHaveText('umím 2 slovíčka');
      await expect(page.getByTestId('me-english-learning')).toHaveText('učím se 1');
      await expect(page.getByTestId('me-english-struggling')).toHaveText('nejde mi 1');
      // Never a zero: math has nothing it finds hard, so no "nejde mi".
      await expect(page.getByTestId('me-math-struggling')).toHaveCount(0);
      await expect(page.getByTestId('me-math-known')).toHaveAttribute('data-count', '1');
      await expect(page.getByTestId('me-math-learning')).toHaveAttribute('data-count', '1');
      await expect(page.getByTestId('me-math-known')).toHaveText('umím 1 příklad');
      // No percentages anywhere.
      await expect(me).not.toContainText('%');
      await expect(page.getByTestId('me-subject-math')).toHaveAttribute('href', '/1/math');
      // The stars won per subject (the bests of the menus): a count with a star.
      await expect(page.getByTestId('me-english-stars')).toContainText('2');
      await expect(page.getByTestId('me-math-stars')).toContainText('3');
      await expect(page.getByTestId('me-saving-later')).toHaveCount(0);
      expect(api.calls()).toEqual(['GET /api/progress']);
    });

    test('"Můj pokrok" before any game', async ({ page }) => {
      await fakeApi(page);
      await page.goto('/1/me');
      // Nothing won yet: a sprout, never a zero; today's game is the suggestion.
      await expect(page.getByTestId('me-english-fresh')).toBeVisible();
      await expect(page.getByTestId('me-math-fresh')).toBeVisible();
      await expect(page.getByTestId('me-english-stars')).toHaveCount(0);
      await expect(page.getByTestId('me-suggest')).toHaveAttribute('data-kind', 'challenge');
      await expect(page.getByTestId('me')).not.toContainText(/\b0\b/);
    });

    test.describe('in grade 2 (three subjects)', () => {
      for (const [width, height] of [
        [360, 740],
        [1280, 800],
      ])
        test(
          `"Můj pokrok" of grade 2 at ${width}x${height}: the main button in view`,
          { tag: '@touch' },
          async ({ page }) => {
            await page.setViewportSize({ width, height });
            await fakeApi(page, {}, STORED);
            await page.goto('/2/me');
            // The same progress seen from grade 2: its words, its games, no stars of grade 1.
            await expect(page.getByTestId('me-english-struggling')).toHaveText('nejde mi 1');
            await expect(page.getByTestId('me-english-known')).toHaveCount(0);
            await expect(page.getByTestId('me-subject-world')).toBeAttached();
            // Never a zero: Prvouka shows only what it has.
            await expect(page.getByTestId('me-world-learning')).toHaveText('učím se 1');
            await expect(page.getByTestId('me-world-known')).toHaveCount(0);
            await expect(page.getByTestId('me-world-struggling')).toHaveCount(0);
            await expect(page.getByTestId('me-subject-world')).not.toContainText(/\b0\b/);
            // The owl's one big button is in view at once, the rest a scroll away on a phone.
            const go = page.getByTestId('me-suggest');
            await expect(go).toBeInViewport({ ratio: 1 });
            expect((await go.boundingBox())!.height).toBeGreaterThanOrEqual(56);
            // F3: "Pro rodiče", small, at the page's end.
            const parentLink = page.getByTestId('me-parent');
            await parentLink.scrollIntoViewIfNeeded();
            await expect(parentLink).toBeInViewport({ ratio: 1 });
            expect((await parentLink.boundingBox())!.height).toBeGreaterThanOrEqual(44);
            const across = await page.evaluate(
              () => document.scrollingElement!.scrollWidth - innerWidth,
            );
            expect(across).toBe(0);
          },
        );
    });
  });
});
