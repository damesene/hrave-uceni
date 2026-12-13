import { expect, test } from '../fixtures';
import { fakeParentApi as fakeApi, loggedIn, NOON, PROFILE } from '../parent-fake';

/**
 * The parent view (docs/plans/accounts.md, F3) against a fake API: the "Pro
 * rodiče" step without a PIN, the PIN pad, what the view shows, the item
 * changes and printing. Requests are counted exactly: opening the view is
 * the unlock and this month with progress.json, plus the month before when
 * the last 30 days reach into it; the child's pages make none of them.
 */

// The fake API answers 403 on purpose (a wrong PIN); each test asserts its calls exactly.
test.use({ allowedErrors: ['/api/'] });

const OPENED = [
  'POST /api/parent/unlock',
  'GET /api/parent/1?month=2026-12&progress=1',
  // The last 30 days reach into November, which has days played.
  'GET /api/parent/1?month=2026-11',
];

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: NOON });
});

test.describe('logged out', () => {
  test('the parent view leads back to the grade and asks nothing', async ({ page }) => {
    const api = await fakeApi(page);
    await page.goto('/1/me/parent');
    await expect(page).toHaveURL('/1');
    expect(api.calls()).toEqual([]);
  });
});

test.describe('without a PIN', () => {
  test.use({ storage: loggedIn() });

  test(
    '"Pro rodiče" from Můj pokrok: the step, then the view in the designed requests',
    { tag: '@touch' },
    async ({ page }) => {
      const api = await fakeApi(page);
      await page.goto('/1/me');
      const link = page.getByTestId('me-parent');
      await expect(link).toHaveText('Pro rodiče');
      await link.click();
      await expect(page).toHaveURL('/1/me/parent');
      await expect(page.getByTestId('parent-no-pin')).toContainText('pnpm user:pin anicka');
      // Nothing asked before the parent opens it.
      expect(api.calls()).toEqual(['GET /api/progress/1']);

      await page.getByTestId('parent-open').click();
      await expect(page.getByTestId('parent-struggles')).toBeVisible();
      expect(api.calls()).toEqual(['GET /api/progress/1', ...OPENED]);

      // The last 30 days: the dots of the days played, games and time.
      const played = page.locator('[data-testid="parent-calendar-day"][data-played="true"]');
      await expect(page.getByTestId('parent-calendar-day')).toHaveCount(30);
      await expect(played).toHaveCount(4);
      await expect(page.getByTestId('parent-totals')).toHaveText('4 dny s hrou · 4 hry · 5 min');

      // What goes wrong, by subject: the word with its direction, math by pattern.
      const english = page.getByTestId('parent-subject-english');
      const pen = english.locator('[data-item="en:pen:cs-en"]');
      await expect(pen).toContainText('pen – propiska');
      await expect(pen).toContainText('česky → anglicky');
      await expect(pen).toContainText('✓ 1 · ✗ 3');
      await expect(pen).toContainText('včera');
      await expect(pen.getByTestId('parent-item-kind')).toHaveText('nejde');
      await expect(
        english.locator('[data-item="en:bag:cs-en"]').getByTestId('parent-item-kind'),
      ).toHaveText('připomenout');
      await expect(english.locator('[data-item="en:book:cs-en"]')).toHaveCount(0);
      const pattern = page.getByTestId('parent-pattern');
      await expect(pattern).toHaveText('Odčítání přes desítku: 7 chyb z 12 pokusů');
      await expect(page.locator('[data-item="math:15-9"]')).toContainText('15 − 9 = 6');
      await expect(page.locator('[data-item="math:14-8"]')).toHaveCount(0);

      // Known words by week: book was known on 2 December.
      const weeks = page.getByTestId('parent-week');
      await expect(weeks).toHaveCount(6);
      await expect(weeks.last()).toHaveAttribute('data-known', '1');
      await expect(weeks.nth(3)).toHaveAttribute('data-known', '0');

      // History: newest day first, the wrong answers with what was answered.
      const days = page.getByTestId('parent-day');
      await expect(days.first()).toHaveAttribute('data-day', '2026-12-08');
      await expect(page.getByTestId('parent-day-broken')).toHaveCount(1);
      const quiz = days.first().locator('[data-game="english:quiz"]');
      await expect(quiz).toContainText('Kvíz · Unit 1');
      await expect(quiz).toContainText('2 z 3');
      await expect(quiz).toContainText('1:05');
      await quiz.locator('summary').click();
      await expect(quiz.getByTestId('parent-given')).toHaveText('odpověď: pencil');

      // Older months on demand, one request each.
      await page.getByTestId('parent-older').click();
      await expect(page.locator('[data-day="2026-10-05"]')).toBeVisible();
      await expect(page.getByTestId('parent-older')).toHaveCount(0);
      expect(api.calls()).toEqual([
        'GET /api/progress/1',
        ...OPENED,
        'GET /api/parent/1?month=2026-10',
      ]);

      // Nothing wider than the screen.
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow).toBe(false);

      // Leaving forgets the unlock: back on the child's pages, nothing more is asked.
      await page.getByTestId('parent-back').click();
      await expect(page).toHaveURL('/1/me');
      await page.getByTestId('me-back').click();
      await expect(page).toHaveURL('/1');
      expect(api.calls()).toHaveLength(5);
      await page.goto('/1/me/parent');
      await expect(page.getByTestId('parent-gate')).toBeVisible();
    },
  );

  test('"Umí to" and "Vynulovat" after a confirm step, one request each', async ({ page }) => {
    const api = await fakeApi(page);
    await page.goto('/1/me/parent');
    await page.getByTestId('parent-open').click();
    const pen = page.locator('[data-item="en:pen:cs-en"]');
    await pen.getByTestId('parent-known').click();
    await expect(pen.getByTestId('parent-confirm')).toHaveText('Označit, že to umí?');
    // "Zpět" changes nothing and asks nothing.
    await pen.getByTestId('parent-confirm-no').click();
    await expect(pen.getByTestId('parent-confirm')).toHaveCount(0);
    expect(api.calls()).toHaveLength(4);

    await pen.getByTestId('parent-known').click();
    await pen.getByTestId('parent-confirm-yes').click();
    await expect(pen).toHaveCount(0);
    expect(api.calls()).toHaveLength(5);
    expect(api.calls()[4]).toBe('POST /api/parent/1/item');
    expect(api.requests[4].postDataJSON()).toEqual({ item: 'en:pen:cs-en', action: 'known' });

    const fact = page.locator('[data-item="math:15-9"]');
    await fact.getByTestId('parent-reset').click();
    await expect(fact.getByTestId('parent-confirm')).toHaveText('Začít s tím znovu od nuly?');
    await fact.getByTestId('parent-confirm-yes').click();
    await expect(fact).toHaveCount(0);
    expect(api.requests[5].postDataJSON()).toEqual({ item: 'math:15-9', action: 'reset' });

    // "Můj pokrok" follows at once, with no request: pen known, the fact forgotten.
    await page.getByTestId('parent-back').click();
    await expect(page.getByTestId('me-english-known')).toHaveText('umím 2 slovíčka');
    await expect(page.getByTestId('me-math-known')).toHaveText('umím 1 příklad');
    await expect(page.getByTestId('me-math-learning')).toHaveText('učím se 1');
    await expect(page.getByTestId('me-math-struggling')).toHaveCount(0);
    expect(api.calls()).toHaveLength(6);
  });

  test('printing shows only the list to practise, black on white', async ({ page }) => {
    await fakeApi(page);
    await page.goto('/1/me/parent');
    await page.getByTestId('parent-open').click();
    await expect(page.getByTestId('parent-struggles')).toBeVisible();
    await page.emulateMedia({ media: 'print' });
    await expect(page.getByTestId('parent-struggles')).toBeVisible();
    await expect(page.locator('[data-item="en:pen:cs-en"]')).toBeVisible();
    for (const id of ['parent-history', 'parent-days', 'parent-weeks', 'parent-print'])
      await expect(page.getByTestId(id)).toBeHidden();
    await expect(page.getByTestId('parent-known').first()).toBeHidden();
    await expect(page.locator('.sky-scene')).toBeHidden();
    await expect(page.getByTestId('waves')).toBeHidden();
    await expect(page.getByText('Na procvičení: Anička, 9. 12. 2026')).toBeVisible();
    const colours = await page.evaluate(() => {
      const list = document.querySelector('[data-testid="parent-struggles"]')!;
      const name = list.querySelector('.name')!;
      return {
        body: getComputedStyle(document.body).backgroundColor,
        text: getComputedStyle(name).color,
        motif: getComputedStyle(document.body, '::before').display,
      };
    });
    expect(colours).toEqual({ body: 'rgb(255, 255, 255)', text: 'rgb(0, 0, 0)', motif: 'none' });
  });
});

test.describe('with a PIN', () => {
  test.use({ storage: loggedIn({ ...PROFILE, pin: true }) });

  test('the PIN pad: a wrong PIN, then the right one typed', async ({ page }) => {
    const api = await fakeApi(page, '2468');
    await page.goto('/1/me/parent');
    await expect(page.getByTestId('parent-no-pin')).toHaveCount(0);
    for (const d of [1, 1, 1, 1]) await page.getByTestId(`numpad-${d}`).click();
    await expect(page.getByTestId('parent-gate-message')).toHaveText(
      'PIN nesedí. Zkuste to znovu.',
    );
    await expect(page.getByTestId('parent-pin-dots')).toHaveAttribute('data-count', '0');
    await page.keyboard.type('2468');
    await expect(page.getByTestId('parent-struggles')).toBeVisible();
    expect(api.calls()).toEqual(['GET /api/progress/1', 'POST /api/parent/unlock', ...OPENED]);
    expect(api.requests[1].postDataJSON()).toEqual({ pin: '1111' });
  });

  test('a PIN set after the app started: the step asks for it', async ({ page }) => {
    await page.addInitScript(() => {
      // The cached profile says no PIN; the API knows better.
      localStorage.setItem(
        'hrave-uceni:account',
        JSON.stringify({ login: 'anicka', name: 'Anička', avatar: '', grade: '1' }),
      );
    });
    await fakeApi(page, '2468');
    await page.route('**/api/progress/**', (route) => route.abort());
    await page.goto('/1/me/parent');
    await page.getByTestId('parent-open').click();
    await expect(page.getByTestId('parent-pin-dots')).toBeVisible();
    await page.keyboard.type('2468');
    await expect(page.getByTestId('parent-struggles')).toBeVisible();
  });
});
