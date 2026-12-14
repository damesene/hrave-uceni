import { expect, test } from '../fixtures';
import { fakeParentApi as fakeApi, loggedIn, manyStruggles, NOON, PROFILE } from '../parent-fake';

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
  'GET /api/parent?month=2026-12&progress=1',
  // The last 30 days reach into November, which has days played.
  'GET /api/parent?month=2026-11',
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
      expect(api.calls()).toEqual(['GET /api/progress']);

      await page.getByTestId('parent-open').click();
      await expect(page.getByTestId('parent-struggles')).toBeVisible();
      expect(api.calls()).toEqual(['GET /api/progress', ...OPENED]);

      // The last 30 days: the dots of the days played, games and time.
      const played = page.locator('[data-testid="parent-calendar-day"][data-played="true"]');
      await expect(page.getByTestId('parent-calendar-day')).toHaveCount(30);
      await expect(played).toHaveCount(4);
      await expect(page.getByTestId('parent-totals')).toHaveText('4 dny s hrou · 4 hry · 5 min');

      // What goes wrong, by subject: one row per item, the direction as a tag.
      const english = page.getByTestId('parent-subject-english');
      await expect(english.getByTestId('parent-legend')).toContainText('č→a z češtiny');
      const pen = english.locator('[data-item="en:pen:cs-en"]');
      await expect(pen).toContainText('pen – propiska');
      await expect(pen.getByTestId('parent-item-direction')).toHaveText('č→a');
      await expect(pen.getByTestId('parent-item-counts')).toHaveText('✓1 ✗3');
      await expect(pen).toContainText('včera');
      await expect(pen.getByTestId('parent-item-due')).toHaveCount(0);
      await expect(
        english.locator('[data-item="en:bag:cs-en"]').getByTestId('parent-item-due'),
      ).toHaveText('zopakovat');
      await expect(english.locator('[data-item="en:book:cs-en"]')).toHaveCount(0);
      // English by unit, math by pattern, with a count.
      await expect(english.getByTestId('parent-group-head').first()).toContainText(
        'Unit 1 – Škola · 2',
      );
      const pattern = page.locator('[data-group="math:sub-borrow"]');
      await expect(pattern.getByTestId('parent-group-head')).toContainText(
        'Odčítání přes desítku · 1',
      );
      await expect(pattern.getByTestId('parent-pattern-answers')).toHaveText('7 chyb z 12 pokusů');
      await expect(page.locator('[data-item="math:15-9"]')).toContainText('15 − 9 = 6');
      await expect(page.locator('[data-item="math:14-8"]')).toHaveCount(0);

      // Known words by week: book was known on 2 December.
      const weeks = page.getByTestId('parent-week');
      await expect(weeks).toHaveCount(6);
      await expect(weeks.last()).toHaveAttribute('data-known', '1');
      await expect(weeks.nth(3)).toHaveAttribute('data-known', '0');

      // History: a line per day, newest first, opening to the games and wrong answers.
      const days = page.getByTestId('parent-day');
      await expect(days.first()).toHaveAttribute('data-day', '2026-12-08');
      await expect(days.first().getByTestId('parent-day-summary')).toContainText(
        '2 hry · 3 min · ✗2',
      );
      await expect(page.getByTestId('parent-day-broken')).toHaveCount(1);
      const quiz = days.first().locator('[data-game="english:quiz"]');
      await expect(quiz).toBeHidden();
      await days.first().getByTestId('parent-day-summary').click();
      await expect(quiz).toContainText('Angličtina · Kvíz · Unit 1');
      await expect(quiz.locator('.subject-icon')).toHaveCount(1);
      // Each game's name whole, never cut: a long one wraps to a second line, no more
      // (on a phone the subject as its icon).
      for (const line of await days.first().locator('.game').all()) {
        const what = line.locator('.what');
        expect(await what.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
        expect(await what.evaluate((el) => getComputedStyle(el).textOverflow)).not.toBe('ellipsis');
        expect((await line.boundingBox())!.height).toBeLessThan(50);
      }
      await expect(quiz).toContainText('2 z 3');
      await expect(quiz).toContainText('1:05');
      await expect(quiz.getByTestId('parent-answer')).toHaveText('pen → „pencil“');
      await expect(days.first().locator('[data-game="math:problems"]')).toContainText(
        '15 − 9 = 6 → „7“',
      );

      // Older months on demand, one request each.
      await page.getByTestId('parent-older').click();
      await expect(page.locator('[data-day="2026-10-05"]')).toBeVisible();
      await expect(page.getByTestId('parent-older')).toHaveCount(0);
      expect(api.calls()).toEqual([
        'GET /api/progress',
        ...OPENED,
        'GET /api/parent?month=2026-10',
      ]);

      // Nothing wider than the screen.
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow).toBe(false);

      // Leaving forgets the unlock: back on the child's pages, nothing more is asked.
      await page.getByTestId('header-back').click();
      await expect(page).toHaveURL('/1/me');
      await page.getByTestId('header-back').click();
      await expect(page).toHaveURL('/1');
      expect(api.calls()).toHaveLength(5);
      await page.goto('/1/me/parent');
      await expect(page.getByTestId('parent-gate')).toBeVisible();
    },
  );

  test('rows are selected, then "Umí to" or "Vynulovat" after a confirm step, one request for all', async ({
    page,
  }) => {
    const api = await fakeApi(page);
    await page.goto('/1/me/parent');
    await page.getByTestId('parent-open').click();
    const row = (key: string) => page.locator(`[data-item="${key}"] .row`);
    await expect(page.getByTestId('parent-bar')).toHaveCount(0);
    await row('en:pen:cs-en').click();
    await expect(row('en:pen:cs-en')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('parent-selected')).toHaveText('Vybráno: 1');
    await page.getByTestId('parent-known').click();
    await expect(page.getByTestId('parent-confirm')).toHaveText('Označit, že to umí?');
    // "Zpět" changes nothing and asks nothing.
    await page.getByTestId('parent-confirm-no').click();
    await expect(page.getByTestId('parent-confirm')).toHaveCount(0);
    expect(api.calls()).toHaveLength(4);

    await page.getByTestId('parent-known').click();
    await page.getByTestId('parent-confirm-yes').click();
    await expect(page.locator('[data-item="en:pen:cs-en"]')).toHaveCount(0);
    await expect(page.getByTestId('parent-bar')).toHaveCount(0);
    expect(api.calls()).toHaveLength(5);
    expect(api.calls()[4]).toBe('POST /api/parent/items');
    expect(api.requests[4].postDataJSON()).toEqual({ items: ['en:pen:cs-en'], action: 'known' });

    // Two rows of two subjects, reset in one request.
    await row('en:bag:cs-en').click();
    await row('math:15-9').click();
    await expect(page.getByTestId('parent-selected')).toHaveText('Vybráno: 2');
    await page.getByTestId('parent-reset').click();
    await expect(page.getByTestId('parent-confirm')).toHaveText(
      'Vynulovat 2 položky a začít znovu?',
    );
    await page.getByTestId('parent-confirm-yes').click();
    await expect(page.locator('[data-item="math:15-9"]')).toHaveCount(0);
    await expect(page.getByTestId('parent-struggles-empty')).toBeVisible();
    expect(api.requests[5].postDataJSON()).toEqual({
      items: ['en:bag:cs-en', 'math:15-9'],
      action: 'reset',
    });

    // "Můj pokrok" follows at once, with no request: pen known, the fact forgotten.
    await page.getByTestId('header-back').click();
    await expect(page.getByTestId('me-english-known')).toHaveText('umím 2 slovíčka');
    await expect(page.getByTestId('me-math-known')).toHaveText('umím 1 příklad');
    await expect(page.getByTestId('me-math-learning')).toHaveText('učím se 1');
    await expect(page.getByTestId('me-math-struggling')).toHaveCount(0);
    expect(api.calls()).toHaveLength(6);
  });

  test('an item the API did not store: a calm notice, the view as stored', async ({ page }) => {
    await fakeApi(page, null, { notStored: ['en:pen:cs-en'] });
    await page.goto('/1/me/parent');
    await page.getByTestId('parent-open').click();
    await page.locator('[data-item="en:pen:cs-en"] .row').click();
    await page.getByTestId('parent-known').click();
    await page.getByTestId('parent-confirm-yes').click();
    await expect(page.getByTestId('parent-not-stored')).toContainText(
      'Něco se teď nepodařilo uložit (1).',
    );
    // The view shows what the API answered (not there), never its own guess.
    await expect(page.locator('[data-item="en:pen:cs-en"]')).toHaveCount(0);
    await expect(page.getByTestId('parent-bar')).toHaveCount(0);
  });

  test('many words: compact rows, the first 15 open, every row printed', async ({ page }) => {
    const api = await fakeApi(page, null, { items: manyStruggles(60) });
    await page.goto('/1/me/parent');
    await page.getByTestId('parent-open').click();
    const english = page.getByTestId('parent-subject-english');
    const rows = english.getByTestId('parent-item');
    await expect(rows).toHaveCount(60);
    const visible = english.locator('[data-testid="parent-item"]:visible');
    await expect(visible).toHaveCount(15);
    // One line per row at this width, 44px or more to tap.
    const heights = await visible.evaluateAll((els) =>
      els.map((e) => e.querySelector('.row')!.getBoundingClientRect().height),
    );
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(44);
    expect(Math.max(...heights)).toBeLessThan(56);
    // A closed group opens by its header.
    const closed = english.locator('[data-testid="parent-group"]:has([aria-expanded="false"])');
    const id = await closed.first().getAttribute('data-group');
    const group = english.locator(`[data-group="${id}"]`).getByTestId('parent-group-head');
    await group.click();
    await expect(group).toHaveAttribute('aria-expanded', 'true');
    await english.getByTestId('parent-show-all').click();
    await expect(visible).toHaveCount(60);
    await expect(english.getByTestId('parent-show-all')).toHaveCount(0);

    // Five words marked known in one request.
    const keys = await rows.evaluateAll((els) => els.slice(0, 5).map((e) => e.dataset.item!));
    for (const key of keys) await page.locator(`[data-item="${key}"] .row`).click();
    await page.getByTestId('parent-known').click();
    await expect(page.getByTestId('parent-confirm')).toHaveText('Označit 5 položek, že je umí?');
    await page.getByTestId('parent-confirm-yes').click();
    await expect(rows).toHaveCount(55);
    expect(api.calls().filter((c) => c.startsWith('POST /api/parent/items'))).toHaveLength(1);
    expect(api.requests.at(-1)!.postDataJSON()).toEqual({ items: keys, action: 'known' });

    // Printed: every row, also those behind "Zobrazit všech".
    await page.reload();
    await page.getByTestId('parent-open').click();
    await expect(english.locator('[data-testid="parent-item"]:visible')).toHaveCount(15);
    await page.emulateMedia({ media: 'print' });
    await expect(english.locator('[data-testid="parent-item"]:visible')).toHaveCount(60);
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
    await expect(page.getByTestId('parent-bar')).toBeHidden();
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

test.describe('acorns', () => {
  test.use({ storage: loggedIn() });

  test(
    'the parent adds and takes acorns: a confirm with the new balance, one request each, never below zero',
    { tag: '@touch' },
    async ({ page }) => {
      const api = await fakeApi(page, null, { acorns: 43 });
      await page.goto('/1/me/parent');
      await page.getByTestId('parent-open').click();
      const box = page.getByTestId('parent-acorns');
      await expect(box.getByTestId('parent-acorns-balance')).toHaveText('Teď má 43 žaludů');
      const amount = box.getByTestId('parent-acorns-amount');
      // Digits only: a sign or a letter never stays.
      await amount.fill('-1a0');
      await expect(amount).toHaveValue('10');
      await box.getByTestId('parent-acorns-note').fill('za úklid');
      await box.getByTestId('parent-acorns-add').click();
      await expect(box.getByTestId('parent-acorns-confirm')).toContainText(
        'Přidat 10 žaludů? Anička bude mít 53 žaludů.',
      );
      expect(api.calls()).toEqual(['GET /api/progress', ...OPENED]);
      await box.getByTestId('parent-acorns-yes').click();
      await expect(box.getByTestId('parent-acorns-balance')).toHaveText('Teď má 53 žaludů');
      await expect(box.getByTestId('parent-acorns-done')).toBeVisible();
      await expect(box.getByTestId('parent-acorns-line').first()).toContainText('+10 žaludů');
      await expect(box.getByTestId('parent-acorns-line').first()).toContainText('za úklid');
      const sent = api.requests.at(-1)!;
      expect(api.calls().at(-1)).toBe('POST /api/parent/acorns');
      expect(sent.postDataJSON()).toMatchObject({ delta: 10, note: 'za úklid' });

      // "Zpět" sends nothing; taking more than there is takes all there is.
      await amount.fill('5');
      await box.getByTestId('parent-acorns-take').click();
      await expect(box.getByTestId('parent-acorns-confirm')).toContainText(
        'Ubrat 5 žaludů? Anička bude mít 48 žaludů.',
      );
      await box.getByTestId('parent-acorns-no').click();
      await amount.fill('80');
      await box.getByTestId('parent-acorns-take').click();
      await expect(box.getByTestId('parent-acorns-confirm')).toContainText(
        'Ubrat 53 žaludů? Anička bude mít 0 žaludů.',
      );
      await box.getByTestId('parent-acorns-yes').click();
      await expect(box.getByTestId('parent-acorns-balance')).toHaveText('Teď má 0 žaludů');
      expect(api.requests.at(-1)!.postDataJSON()).toMatchObject({ delta: -53 });
      expect(api.calls().filter((c) => c === 'POST /api/parent/acorns')).toHaveLength(2);
      await amount.fill('3');
      await expect(box.getByTestId('parent-acorns-take')).toBeDisabled();
    },
  );

  test('the child is told about an addition once, never about a removal', async ({ page }) => {
    const api = await fakeApi(page, null, { acorns: 43 });
    await page.goto('/1/me/parent');
    await page.getByTestId('parent-open').click();
    const box = page.getByTestId('parent-acorns');
    await box.getByTestId('parent-acorns-amount').fill('10');
    await box.getByTestId('parent-acorns-add').click();
    await box.getByTestId('parent-acorns-yes').click();
    await expect(box.getByTestId('parent-acorns-balance')).toHaveText('Teď má 53 žaludů');
    await box.getByTestId('parent-acorns-amount').fill('4');
    await box.getByTestId('parent-acorns-take').click();
    await box.getByTestId('parent-acorns-yes').click();
    await expect(box.getByTestId('parent-acorns-balance')).toHaveText('Teď má 49 žaludů');

    await page.goto('/1/me');
    // The owl says it in her bubble, once.
    await expect(page.getByTestId('me-parent-gift')).toHaveText('Rodiče ti poslali 10 žaludů 💛');
    await expect(page.getByTestId('me-bubble')).toContainText('Rodiče ti poslali');
    await expect(page.getByTestId('header-balance')).toHaveAttribute('data-balance', '49');
    // Once: the next visit says nothing (and asks nothing new of the API but the start).
    await page.reload();
    await expect(page.getByTestId('me-suggest')).toBeVisible();
    await expect(page.getByTestId('me-parent-gift')).toHaveCount(0);
    expect(api.calls().filter((c) => c.startsWith('POST /api/parent/acorns'))).toHaveLength(2);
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
    expect(api.calls()).toEqual(['GET /api/progress', 'POST /api/parent/unlock', ...OPENED]);
    expect(api.requests[1].postDataJSON()).toEqual({ pin: '1111' });
  });

  test('a PIN set after the app started: the step asks for it', async ({ page }) => {
    await page.addInitScript(() => {
      // The cached profile says no PIN; the API knows better.
      localStorage.setItem(
        'hrave-uceni:account',
        JSON.stringify({ login: 'anicka', name: 'Anička', avatar: '' }),
      );
    });
    await fakeApi(page, '2468');
    await page.route('**/api/progress', (route) => route.abort());
    await page.goto('/1/me/parent');
    await page.getByTestId('parent-open').click();
    await expect(page.getByTestId('parent-pin-dots')).toBeVisible();
    await page.keyboard.type('2468');
    await expect(page.getByTestId('parent-struggles')).toBeVisible();
  });
});

test.describe('one history for every grade', () => {
  test.use({ storage: loggedIn() });

  test('a game of another grade is in the history, named with its grade', async ({ page }) => {
    const started = '2026-12-03T09:00:00.000Z';
    await fakeApi(page, null, {
      days: {
        '2026-12-03': {
          version: 1,
          day: '2026-12-03',
          games: [
            {
              id: 'game-grade-2',
              game: 'math:problems',
              grade: '2',
              started,
              finished: true,
              result: { correct: 1, total: 1, mode: 'score' },
              seconds: 60,
              answers: [{ item: 'math:47+28', right: true, at: started }],
              practised: [],
              batches: ['batch-grade-2'],
            },
          ],
        },
      },
    });
    await page.goto('/1/me/parent');
    await page.getByTestId('parent-open').click();
    const day = page.locator('[data-testid="parent-day"][data-day="2026-12-03"]');
    await day.getByTestId('parent-day-summary').click();
    await expect(day.locator('[data-game="math:problems"]')).toContainText(
      'Matematika · Příklady · 2. třída',
    );
    // The same history in grade 2, the game there without the label.
    await page.goto('/2/me/parent');
    await page.getByTestId('parent-open').click();
    const there = page.locator('[data-testid="parent-day"][data-day="2026-12-03"]');
    await there.getByTestId('parent-day-summary').click();
    await expect(there.locator('[data-game="math:problems"]')).not.toContainText('2. třída');
    await expect(there.locator('[data-game="math:problems"]')).toContainText(
      'Matematika · Příklady',
    );
  });
});

test.describe('local days', () => {
  test.use({ storage: loggedIn(), timezoneId: 'Europe/Prague' });

  test('a game at 0:30 in Prague shows on that day, not the UTC day before', async ({ page }) => {
    const late = '2026-12-02T23:30:00.000Z';
    await fakeApi(page, null, {
      days: {
        '2026-12-02': {
          version: 1,
          day: '2026-12-02',
          games: [
            {
              id: 'game-late',
              game: 'math:problems',
              grade: '1',
              started: late,
              finished: true,
              result: { correct: 1, total: 1, mode: 'score' },
              seconds: 60,
              answers: [{ item: 'math:3+4', right: true, at: late }],
              practised: [],
              batches: ['batch-late'],
            },
          ],
        },
      },
    });
    await page.goto('/1/me/parent');
    await page.getByTestId('parent-open').click();
    await expect(
      page.locator('[data-testid="parent-calendar-day"][title="2026-12-03"]'),
    ).toHaveAttribute('data-played', 'true');
    await expect(
      page.locator('[data-testid="parent-calendar-day"][title="2026-12-02"]'),
    ).toHaveAttribute('data-played', 'false');
    await expect(page.locator('[data-testid="parent-day"][data-day="2026-12-03"]')).toHaveCount(1);
    await expect(page.locator('[data-testid="parent-day"][data-day="2026-12-02"]')).toHaveCount(0);
  });
});
