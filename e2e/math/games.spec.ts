import { effectLog, expect, gradeStorage, MINIMAL_SETTINGS, test } from '../fixtures';
import { CAULDRON_BREW_PAUSE, setRange, skipPause, typeNumber, weigh } from '../play';

/**
 * One play-through per finishing math game (plan step 0.8), with the minimal
 * game sizes seeded by the fixture: 3 math tasks, 1 cauldron round, 3 train stops.
 */

for (const kind of ['addition', 'subtraction', 'mixed']) {
  // One kind on a phone (@touch): the others differ only in the numbers.
  test(
    `Pyramid ${kind}: every cell right`,
    { tag: kind === 'addition' ? '@touch' : [] },
    async ({ page }) => {
      await page.goto(`/1/math/pyramids/${kind}`);
      const cells = page.getByTestId('pyramid-cell');
      await expect(cells.first()).toBeVisible();
      const count = await cells.count();
      expect(count).toBeGreaterThan(0);
      for (let i = 0; i < count; i++) {
        await cells.nth(i).click();
        await typeNumber(page, (await cells.nth(i).getAttribute('data-answer')) ?? '');
      }
      await page.getByTestId('pyramid-check').click();
      await expect(page.getByTestId('done-screen')).toBeVisible();
    },
  );
}

// With every cell filled no cell is selected: Enter on the focused check button checks.
test('Pyramids: Enter on the focused check button checks the pyramid', async ({ page }) => {
  await page.goto('/1/math/pyramids/addition');
  const cells = page.getByTestId('pyramid-cell');
  await expect(cells.first()).toBeVisible();
  for (let i = 0; i < (await cells.count()); i++) {
    await cells.nth(i).click();
    await typeNumber(page, (await cells.nth(i).getAttribute('data-answer')) ?? '');
  }
  await page.getByTestId('pyramid-check').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('done-screen')).toBeVisible();
});

test.describe('Pyramid up to 100', { tag: '@touch' }, () => {
  test.use({
    storage: { ...MINIMAL_SETTINGS, ...gradeStorage('1', { 'math:pyramid-max': '100' }) },
  });

  test('accepts three-digit answers', async ({ page }) => {
    await page.goto('/1/math/pyramids/addition');
    const cell = page.getByTestId('pyramid-cell').first();
    await cell.click();
    for (const digit of '123') await page.getByTestId(`numpad-${digit}`).click();
    await expect(cell).toContainText('123');
  });
});

test.describe('Math Learn', () => {
  // Fixed in 1.6 (synchronous init): the first render used to draw 0 + 0 and log SVG errors.
  test('draws its first problem without SVG errors', async ({ page }) => {
    await page.goto('/1/math/learn/addition');
    await expect(page.getByTestId('numpad-confirm')).toBeVisible();
  });

  for (const kind of ['addition', 'subtraction']) {
    test(
      `${kind}: every answer right`,
      { tag: kind === 'addition' ? '@touch' : [] },
      async ({ page }) => {
        await page.goto(`/1/math/learn/${kind}`);
        for (let i = 0; i < 3; i++) {
          await expect(page.getByTestId('numpad-confirm')).toBeVisible();
          await expect(page.getByTestId('game-round')).toHaveText(`${i + 1} / 3`);
          const answer = await page.getByTestId('mathlearn-problem').getAttribute('data-answer');
          await typeNumber(page, answer ?? '');
          await expect(page.getByTestId('numpad-confirm')).toBeHidden();
          await skipPause(page);
        }
        await expect(page.getByTestId('done-score')).toHaveText('3 / 3');
      },
    );
  }
});

test('Cauldron: the right amount', { tag: '@touch' }, async ({ page }) => {
  await page.goto('/1/math/cauldron');
  await page.getByTestId('menu-play').click();
  const game = page.getByTestId('cauldron');
  // The known ingredients drop in first (once the game is there).
  await expect(game).toBeVisible();
  await skipPause(page);
  await expect(game).toHaveAttribute('data-phase', 'playing');
  await weigh(page, Number(await game.getAttribute('data-answer')));
  await page.getByTestId('cauldron-brew').click();
  // Only up to the brew's effect: the done screen would add its fanfare.
  await skipPause(page, CAULDRON_BREW_PAUSE);
  await expect.poll(() => effectLog(page)).toEqual(['correct']);
  await skipPause(page);
  await expect(page.getByTestId('done-score')).toHaveText('1 / 1');
  await expect.poll(() => effectLog(page)).toEqual(['correct', 'finish']);
});

// Nothing weighed: Enter is no brew, so it stays with the focused spoon and weighs.
test('Cauldron: Enter on a focused spoon with nothing weighed adds to the scale', async ({
  page,
}) => {
  await page.goto('/1/math/cauldron');
  await page.getByTestId('menu-play').click();
  await expect(page.getByTestId('cauldron')).toBeVisible();
  await skipPause(page);
  await expect(page.getByTestId('cauldron')).toHaveAttribute('data-phase', 'playing');
  await page.getByTestId('spoon-1').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('cauldron-measured')).toHaveText('1');
});

test('Train: every stop right', { tag: '@touch' }, async ({ page }) => {
  await page.goto('/1/math/train');
  await page.getByTestId('menu-play').click();
  const game = page.getByTestId('train');
  for (let i = 0; i < 3; i++) {
    await expect(game).toHaveAttribute('data-phase', 'playing');
    await expect(page.getByTestId('game-round')).toHaveText(`${i + 1} / 3`);
    await setRange(page, 'train-slider', (await game.getAttribute('data-answer')) ?? '');
    await page.getByTestId('train-submit').click();
    await expect(game).toHaveAttribute('data-phase', 'correct');
    await page.getByTestId('train-submit').click();
  }
  await expect(page.getByTestId('done-score')).toHaveText('3 / 3');
  await expect.poll(() => effectLog(page)).toEqual(['correct', 'correct', 'correct', 'finish']);
});

// Enter on the focused button is its click only: the game used to submit and
// continue at once, skipping the "correct" state.
test('Train: Enter on the focused button answers once', async ({ page }) => {
  await page.goto('/1/math/train');
  await page.getByTestId('menu-play').click();
  const game = page.getByTestId('train');
  await setRange(page, 'train-slider', (await game.getAttribute('data-answer')) ?? '');
  await page.getByTestId('train-submit').focus();
  await page.keyboard.press('Enter');
  await expect(game).toHaveAttribute('data-phase', 'correct');
});

// Keys belong to the game only while focus is in it: a focused header link still works.
test('Pyramids: Enter on the focused back link leaves the game', async ({ page }) => {
  await page.goto('/1/math/pyramids/addition');
  await expect(page.getByTestId('pyramid-cell').first()).toBeVisible();
  await page.getByTestId('header-back').focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/1/math/pyramids');
});

// The keypad keeps focus after a click: Enter must still confirm (the game takes
// the key), not click the focused digit and type it again.
test('Math Learn: Enter after clicking a digit confirms the answer', async ({ page }) => {
  await page.goto('/1/math/learn/addition');
  const answer = (await page.getByTestId('mathlearn-problem').getAttribute('data-answer')) ?? '';
  for (const digit of answer) await page.getByTestId(`numpad-${digit}`).click();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('numpad-confirm')).toBeHidden();
  await expect(page.getByTestId('mathlearn-problem')).toContainText(answer);
});
