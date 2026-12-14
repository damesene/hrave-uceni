import { fakeApi, LOGGED_IN, PROGRESS } from '../accounts-fake';
import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures';
import { answerQuiz } from '../play';

/**
 * Spaced review (docs/plans/accounts.md, A10 as replaced on 2026-12-13): a
 * known item past its review interval shows as due again on "Můj pokrok",
 * in the album (🔁) and in practice, worked out from the time alone; a right
 * answer brings it straight back.
 */

test.use({ allowedErrors: ['/api/'], storage: LOGGED_IN });

/** Wednesday 9 December 2026, noon (local time). */
const NOON = new Date(2026, 11, 9, 12);
/** Monday 7 December 2026, noon: six days after the last answers. */
const MONDAY = new Date(2026, 11, 7, 12);
const LAST = new Date(2026, 11, 1, 10).toISOString();

const STORED = {
  ...PROGRESS,
  items: {
    // bag: known, on the first interval (7 days); book: known, reviewed up to 30 days.
    'en:bag:cs-en': { l: 4, r: 3, w: 0, t: LAST, k: LAST, s: 2 },
    'en:book:cs-en': { l: 4, r: 6, w: 0, t: LAST, k: LAST, s: 2, i: 30 },
  },
};

/** "Můj pokrok" → album → Unit 1, inside the app (a reload would load the progress again). */
async function openUnit1(page: Page) {
  await page.getByTestId('me-tile-album').click();
  await page.getByTestId('album-page-english-unit1').click();
  await expect(page).toHaveURL('/1/me/album/english-unit1');
}

const sticker = (page: Page, id: string) =>
  page.locator(`[data-testid="album-sticker"][data-id="${id}"]`);

test('before its interval a known word is known: nothing waits', async ({ page }) => {
  await page.clock.install({ time: MONDAY });
  await fakeApi(page, {}, STORED);
  await page.goto('/1/me');
  await expect(page.getByTestId('me-tile-practice')).toHaveAttribute('data-count', '0');
  await openUnit1(page);
  await expect(sticker(page, 'en:bag')).toHaveAttribute('data-state', 'known');
  await expect(sticker(page, 'en:bag')).not.toContainText('🔁');
});

test('past its interval a known word is due: 🔁 in the album, offered in practice; a right answer brings it back', async ({
  page,
}) => {
  await page.clock.install({ time: NOON });
  const api = await fakeApi(page, {}, STORED);
  await page.goto('/1/me');
  await expect(page.getByTestId('me-tile-practice')).toHaveAttribute('data-count', '1');

  await openUnit1(page);
  // Reached once, never lost: the sticker keeps its colour with 🔁.
  await expect(page.getByTestId('album-page-count')).toHaveText('2 z 10');
  await expect(sticker(page, 'en:bag')).toHaveAttribute('data-state', 'due');
  await expect(sticker(page, 'en:bag')).toContainText('🔁');
  // The well-reviewed word is still known.
  await expect(sticker(page, 'en:book')).toHaveAttribute('data-state', 'known');

  await page.getByTestId('header-back').click();
  await page.getByTestId('header-back').click();
  await expect(page).toHaveURL('/1/me');
  await page.getByTestId('me-tile-practice').click();
  await expect(page).toHaveURL('/1/english/practice');
  const asked: string[] = [];
  for (let i = 1; i <= 2; i++) {
    asked.push((await page.getByTestId('quiz-question').getAttribute('data-word'))!);
    await answerQuiz(page, 1, { from: i, total: 2 });
  }
  expect(asked.sort()).toEqual(['bag', 'book']);
  await expect(page.getByTestId('done-screen')).toBeVisible();
  await expect(page.getByTestId('practice-better-item')).toHaveText(['🎒 taška → bag']);
  await expect.poll(() => api.calls().filter((c) => c === 'POST /api/results').length).toBe(1);

  // Back to "umím" at once, with no further request.
  await page.getByTestId('done-home').click();
  await expect(page).toHaveURL('/1/me');
  await expect(page.getByTestId('me-tile-practice')).toHaveAttribute('data-count', '0');
  await openUnit1(page);
  await expect(sticker(page, 'en:bag')).toHaveAttribute('data-state', 'known');
  await expect(sticker(page, 'en:bag')).not.toContainText('🔁');
  expect(api.calls()).toEqual(['GET /api/progress', 'POST /api/results']);
});
