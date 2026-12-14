import { expect, gradeStorage, MINIMAL_SETTINGS, test } from '../fixtures';
import { skipPause, typeNumber, weigh } from '../play';

/** Plan step 3.4: grade 2 math goes to 100 (D13). */

test.use({
  storage: {
    ...MINIMAL_SETTINGS,
    'hrave-uceni:grade': '2',
    ...gradeStorage('2', {
      'en:max-game': '3',
      'en:max-pexeso': '4',
      'en:max-chain': '2',
      'math:cauldron-count': '1',
      'math:pyramid-count': '1',
    }),
  },
});

// Addition pyramids have a top of at least a quarter of the maximum: above 20 only to 100.
test('Pyramid to 100: every cell right, numbers above 20', async ({ page }) => {
  await page.goto('/2/math/pyramids/addition');
  const cells = page.getByTestId('pyramid-cell');
  await expect(cells.first()).toBeVisible();
  const values = (await page.locator('.cell.given .cell-num').allTextContents()).map(Number);
  const count = await cells.count();
  for (let i = 0; i < count; i++) {
    const answer = (await cells.nth(i).getAttribute('data-answer')) ?? '';
    values.push(Number(answer));
    await cells.nth(i).click();
    await typeNumber(page, answer);
  }
  await page.getByTestId('pyramid-check').click();
  await expect(page.getByTestId('done-screen')).toBeVisible();
  expect(Math.max(...values)).toBeGreaterThan(20);
  expect(Math.max(...values)).toBeLessThanOrEqual(100);
});

test('Cauldron to 50: the right amount', async ({ page }) => {
  await page.goto('/2/math/cauldron');
  await page.getByTestId('menu-play').click();
  const game = page.getByTestId('cauldron');
  await expect(game).toBeVisible();
  await skipPause(page);
  await expect(game).toHaveAttribute('data-phase', 'playing');
  const amount = Number(await game.getAttribute('data-answer'));
  expect(amount).toBeLessThanOrEqual(50);
  await weigh(page, amount);
  await page.getByTestId('cauldron-brew').click();
  await skipPause(page);
  await expect(page.getByTestId('done-score')).toHaveText('1 / 1');
});

test.describe('Cauldron range', () => {
  // The largest draw: the total is the grade's maximum (default 50).
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      Math.random = () => 0.999;
    });
  });

  test('reaches 50 in grade 2', async ({ page }) => {
    await page.goto('/2/math/cauldron/play');
    await expect(page.getByTestId('cauldron')).toHaveAttribute('data-total', '50');
  });
});
