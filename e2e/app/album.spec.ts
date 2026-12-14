import { challengeKey } from '../../src/lib/economy/challenges';
import { deviceOffset, localDayAt } from '../../src/lib/economy/days';
import { challengesAt, fakeApi, LOGGED_IN, PROGRESS, wallet } from '../accounts-fake';
import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures';
import { expectRound, skipPause } from '../play';

/**
 * "Moje album" and "Něco nového" (docs/plans/accounts.md, A12, A14, F5; on
 * "Můj pokrok" the album's tile and the owl's suggestion, owner 2026-12-14)
 * against the fake API: everything from the progress loaded at the start and
 * the grade's words (a static file), never a request of their own.
 */

test.use({ allowedErrors: ['/api/'] });

/** Wednesday 9 December 2026, noon (local time). */
const NOON = new Date(2026, 11, 9, 12);
const at = (month: number, day: number) => new Date(2026, month - 1, day, 10).toISOString();
const item = (l: number, s?: number, t = at(12, 8)) => ({ l, r: 2, w: 1, t, ...(s ? { s } : {}) });
const best = { correct: 7, total: 10, mode: 'score', stars: 2, at: at(12, 8) };

const STORED = {
  ...PROGRESS,
  items: {
    // pen: Odvážlivec; book: known; bag: known once, not seen for weeks (🔁); pencil: learning.
    'en:pen:cs-en': item(4, 3),
    'en:book:cs-en': item(4, 2),
    'en:bag:en-cs': item(4, 2, at(11, 1)),
    'en:pencil:cs-en': item(2),
    'math:3+4': item(4, 2),
    'math:15-9': item(1, 1),
  },
  best: { '1': { 'english:quiz:unit1': best } },
};

const sticker = (page: Page, id: string) =>
  page.locator(`[data-testid="album-sticker"][data-id="${id}"]`);

test.describe('logged out', () => {
  test('the album is not there: its pages go to the grade, nothing is asked', async ({ page }) => {
    const api = await fakeApi(page);
    await page.goto('/1/me/album');
    await expect(page).toHaveURL('/1');
    await page.goto('/1/me/album/english-unit1');
    await expect(page).toHaveURL('/1');
    await expect(page.getByTestId('subject-english')).toBeVisible();
    expect(api.calls()).toEqual([]);
  });
});

test.describe('logged in', () => {
  test.use({ storage: LOGGED_IN });
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: NOON });
  });

  test('the tiles, the album and its pages: no request but the start', async ({ page }) => {
    const api = await fakeApi(page, {}, STORED);
    await page.goto('/1/me');
    // pen, book, bag and 4 + 3: four stickers (the tile has no words). Never a zero.
    await expect(page.getByTestId('me-tile-album')).toHaveAttribute('data-stickers', '4');
    await expect(page.getByTestId('me')).not.toContainText(/\b0\b|neumíš|chyb|prohrál/i);

    await page.getByTestId('me-tile-album').click();
    await expect(page).toHaveURL('/1/me/album');
    await expect(page.getByTestId('album-summary')).toHaveText('4 nálepky, 1 🦁');
    // Learning only, a subject at a time: nothing played yet, the grade's first subject.
    await expect(page.getByRole('tab')).toHaveText(['Angličtina', 'Matematika']);
    await expect(page.getByTestId('album-tab-english')).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByTestId('album-page-math-add-10')).toHaveCount(0);
    await expect(page.getByTestId('album')).not.toContainText(/Kamarádi|Dárky|U hnízda/);
    await expect(page.getByTestId('album-page-english-unit1')).toContainText('3 z 10');
    // A page with nothing reached shows how many stickers it has, never "0 z".
    await expect(page.getByTestId('album-page-english-unit2')).toContainText('11 nálepek');
    await expect(page.getByTestId('album')).not.toContainText(/\b0 z\b/);
    // The math tab: its URL keeps it.
    await page.getByTestId('album-tab-math').click();
    await expect(page).toHaveURL('/1/me/album?subject=math');
    await expect(page.getByTestId('album-tab-math')).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByTestId('album-page-english-unit1')).toHaveCount(0);
    await expect(page.getByTestId('album-page-math-add-10')).toContainText('1 z 26');
    await expect(page.getByTestId('album-page-math-sub-20')).toContainText('10 nálepek');
    // Grade 1 counts to 20: no page to 100.
    await expect(page.getByTestId('album-page-math-add-100')).toHaveCount(0);
    await expect(page.getByTestId('album')).not.toContainText(/\b0 z\b/);
    // Arrow keys move between the tabs.
    await page.getByTestId('album-tab-math').focus();
    await page.keyboard.press('ArrowLeft');
    await expect(page.getByTestId('album-tab-english')).toBeFocused();
    await expect(page).toHaveURL('/1/me/album?subject=english');
    await expect(page.getByTestId('album-page-english-unit1')).toBeVisible();

    await page.getByTestId('album-page-english-unit1').click();
    await expect(page).toHaveURL('/1/me/album/english-unit1');
    await expect(page.getByTestId('album-page-count')).toHaveText('3 z 10');
    const states = async (id: string) => [
      await sticker(page, id).getAttribute('data-state'),
      await sticker(page, id).getAttribute('data-brave'),
    ];
    expect(await states('en:pen')).toEqual(['known', 'true']);
    expect(await states('en:book')).toEqual(['known', null]);
    expect(await states('en:bag')).toEqual(['due', null]);
    expect(await states('en:pencil')).toEqual(['learning', null]);
    expect(await states('en:chair')).toEqual(['new', null]);
    await expect(sticker(page, 'en:bag')).toContainText('🔁');
    await expect(sticker(page, 'en:pen')).toContainText('🦁');
    await expect(sticker(page, 'en:pen').getByRole('button')).toHaveAccessibleName(
      'pen: umím, Odvážlivec',
    );
    await expect(page.getByTestId('album-legend')).toContainText('Odvážlivec');

    // Back to the album at the page's tab.
    await page.getByTestId('header-back').click();
    await expect(page).toHaveURL('/1/me/album?subject=english');
    await page.getByTestId('album-tab-math').click();
    await page.getByTestId('album-page-math-add-10').click();
    await expect(page).toHaveURL('/1/me/album/math-add-10');
    // 3 + 4 shows as its pair, "4 + 3"; a math sticker is not a button.
    await expect(sticker(page, 'math:4+3')).toHaveAttribute('data-state', 'known');
    await expect(sticker(page, 'math:4+3')).toContainText('4 + 3');
    await expect(page.getByTestId('album-stickers').getByRole('button')).toHaveCount(0);
    await page.getByTestId('header-back').click();
    await expect(page).toHaveURL('/1/me/album?subject=math');
    await expect(page.getByTestId('album-tab-math')).toHaveAttribute('aria-selected', 'true');
    await page.getByTestId('album-page-math-sub-20').click();
    await expect(sticker(page, 'math:15-')).toHaveAttribute('data-state', 'learning');

    await page.getByTestId('header-back').click();
    await page.getByTestId('header-back').click();
    await expect(page).toHaveURL('/1/me');
    expect(api.calls()).toEqual(['GET /api/progress']);
  });

  test('an English sticker reads its word, with the speaking look', async ({ page }) => {
    // A word that keeps playing, so the sticker stays in its speaking state.
    await page.addInitScript(() => {
      (window as unknown as { Audio: unknown }).Audio = class {
        src = '';
        paused = true;
        onended = null;
        onerror = null;
        play() {
          this.paused = false;
          return Promise.resolve();
        }
        pause() {
          this.paused = true;
        }
      };
    });
    await fakeApi(page, {}, STORED);
    await page.goto('/1/me/album/english-unit1');
    const pen = sticker(page, 'en:pen').getByRole('button');
    await pen.click();
    await expect(pen).toHaveClass(/speaking/);
    await sticker(page, 'en:chair').getByRole('button').click();
    await expect(pen).not.toHaveClass(/speaking/);
  });

  test('an unknown album page is the 404 page', async ({ page }) => {
    await fakeApi(page, {}, STORED);
    await page.goto('/1/me/album/math-add-100');
    await expect(page.getByTestId('error-page')).toHaveAttribute('data-status', '404');
  });

  test('Odvážlivec: a fact once hard becomes known in a practice round', async ({ page }) => {
    const api = await fakeApi(
      page,
      {},
      {
        ...PROGRESS,
        // 3 + 4 was hard and is learning now; 5 − 2 is hard, so a round waits.
        items: { 'math:3+4': item(3, 1), 'math:5-2': item(1, 1) },
      },
    );
    await page.goto('/1/me');
    await expect(page.getByTestId('me-tile-album')).toHaveAttribute('data-stickers', '0');
    await page.getByTestId('me-tile-practice').click();
    for (let round = 1; round <= 2; round++) {
      await expectRound(page, round, 2);
      const problem = page.getByTestId('problems-problem');
      const [a, op, b] = await Promise.all(
        ['data-a', 'data-op', 'data-b'].map((n) => problem.getAttribute(n)),
      );
      await page.keyboard.type(
        String(op === 'add' ? Number(a) + Number(b) : Number(a) - Number(b)),
      );
      await page.keyboard.press('Enter');
      await expect(page.getByTestId('problems-status')).toContainText('Správně');
      await skipPause(page);
    }
    await expect(page.getByTestId('done-screen')).toBeVisible();
    await page.getByTestId('done-home').click();
    await expect(page).toHaveURL('/1/me');
    await expect(page.getByTestId('me-tile-album')).toHaveAttribute('data-stickers', '1');
    await page.getByTestId('me-tile-album').click();
    // The subject played last opens.
    await expect(page.getByTestId('album-tab-math')).toHaveAttribute('aria-selected', 'true');
    await page.getByTestId('album-page-math-add-10').click();
    await expect(sticker(page, 'math:4+3')).toHaveAttribute('data-state', 'known');
    await expect(sticker(page, 'math:4+3')).toHaveAttribute('data-brave', 'true');
    await expect(sticker(page, 'math:4+3').getByRole('img')).toHaveAccessibleName(
      '4 + 3: umím, Odvážlivec',
    );
    await page.getByTestId('header-back').click();
    await page.getByTestId('album-page-math-sub-10').click();
    await expect(sticker(page, 'math:5-2')).toHaveAttribute('data-state', 'learning');
    await expect.poll(() => api.calls()).toEqual(['GET /api/progress', 'POST /api/results']);
  });

  test('every game played: the owl suggests the next unit not played yet', async ({ page }) => {
    const games = ['quiz', 'pexeso', 'truefalse', 'chain', 'speech'];
    // Today's game already played (its stamp paid) and nothing to practise: something new.
    const now = NOON.getTime();
    const play = challengesAt(now).find((c) => c.kind === 'play')!;
    const day = localDayAt(now, deviceOffset(NOON));
    // Nothing hard and nothing due again (bag is): nothing waits to be practised.
    const { 'math:15-9': _hard, 'en:bag:en-cs': _due, ...fine } = STORED.items;
    void [_hard, _due];
    await fakeApi(
      page,
      {},
      {
        ...STORED,
        items: fine,
        best: {
          '1': {
            ...Object.fromEntries(games.map((g) => [`english:${g}:unit1`, best])),
            ...Object.fromEntries(
              ['learn:addition', 'pyramids:addition', 'cauldron', 'train'].map((g) => [
                `math:${g}`,
                best,
              ]),
            ),
          },
        },
        recent: [{ id: 'game-0001', g: 'english:learn', gr: '1', at: at(12, 8), n: 10 }],
      },
      undefined,
      { wallet: wallet({ days: { [day]: { g: 1, c: [challengeKey('1', play.id)] } } }) },
    );
    await page.goto('/1/me');
    const go = page.getByTestId('me-suggest');
    await expect(go).toHaveAttribute('data-kind', 'new');
    await expect(go).toHaveText(/Unit 2 – Barvy/);
    await expect(go).toHaveAttribute('href', '/1/english/unit2');
    await expect(page.getByTestId('me-suggest-line')).toHaveText('Zkusíme něco nového?');
  });

  test("the same progress in grade 2: its own suggestion and album, none of grade 1's words", async ({
    page,
  }) => {
    await fakeApi(page, {}, STORED);
    await page.goto('/2/me');
    await page.getByTestId('me-tile-album').click();
    await expect(page).toHaveURL('/2/me/album');
    await page.getByTestId('album-page-english-unit1').click();
    await expect(page.getByTestId('album-sticker').first()).toBeVisible();
    await expect(sticker(page, 'en:pen')).toHaveCount(0);
    // A fact is a fact in any grade: 3 + 4 known in grade 1 is known here.
    await page.goto('/2/me/album/math-add-10');
    await expect(sticker(page, 'math:4+3')).toHaveAttribute('data-state', 'known');
  });

  test.describe('in grade 2', () => {
    for (const [width, height] of [
      [360, 740],
      [844, 390],
      [1280, 800],
    ])
      test(
        `${width}x${height}: the owl's button in view, the tiles and the album fit`,
        { tag: '@touch' },
        async ({ page }) => {
          await page.setViewportSize({ width, height });
          await fakeApi(
            page,
            {},
            {
              ...PROGRESS,
              items: {
                'en:jacket:cs-en': item(1, 1),
                'math:37+45': item(4, 3),
                'clock:analog:to-words:quarter': item(4, 2),
              },
            },
          );
          await page.goto('/2/me');
          const across = () =>
            page.evaluate(() => document.scrollingElement!.scrollWidth - innerWidth);
          const go = page.getByTestId('me-suggest');
          // A phone on its side scrolls to it; elsewhere it is in view at once.
          if (height < 500) await go.scrollIntoViewIfNeeded();
          await expect(go).toBeInViewport({ ratio: 1 });
          for (const id of ['me-tile-world', 'me-tile-album', 'me-tile-practice']) {
            const tile = page.getByTestId(id);
            await tile.evaluate((el) => el.scrollIntoView({ block: 'center' }));
            await expect(tile).toBeInViewport({ ratio: 1 });
            expect((await tile.boundingBox())!.height).toBeGreaterThanOrEqual(48);
          }
          await expect(page.getByTestId('me-tile-album')).toHaveAttribute('data-stickers', '2');
          expect(await across()).toBe(0);

          await page.getByTestId('me-tile-album').click();
          // A tab per subject of the grade, each at least 48px, side by side.
          await expect(page.getByRole('tab')).toHaveText(['Angličtina', 'Matematika', 'Prvouka']);
          for (const tab of await page.getByRole('tab').all()) {
            expect((await tab.boundingBox())!.height).toBeGreaterThanOrEqual(48);
            await expect(tab).toBeInViewport({ ratio: 1 });
          }
          // Grade 2 counts to 100: its pages are there; a clock page per clock.
          await page.getByTestId('album-tab-math').click();
          await expect(page.getByTestId('album-page-math-add-100')).toContainText('1 z 8');
          expect(await across()).toBe(0);
          await page.getByTestId('album-tab-world').click();
          await expect(page.getByTestId('album-page-world-analog')).toContainText('1 z 8');
          expect(await across()).toBe(0);
          await page.getByTestId('album-page-world-analog').click();
          await expect(sticker(page, 'clock:analog:to-words:quarter')).toHaveAttribute(
            'data-state',
            'known',
          );
          expect(await across()).toBe(0);
        },
      );
  });
});
