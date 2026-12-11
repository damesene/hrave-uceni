import { category, type Category } from './data';
import { expect, MINIMAL_SETTINGS, test } from './fixtures';
import { answerQuiz } from './play';

/**
 * Today's wrong behavior, written as the correct expectation and marked
 * test.fail until the plan step named in each test fixes it.
 */

test('Memory Chain results count the cards actually played', async ({ page }) => {
  test.fail(true, 'fixed in plan step 1.7 (results.ts): total is hard-coded to 3');
  // No sorting needed: the total is wrong whatever the order (drag is covered in games.spec.ts).
  await page.goto('/english/unit1/chain');
  await expect(page.getByTestId('chain-memorize-card')).toHaveCount(2);
  await page.getByTestId('chain-start').click();
  await page.getByTestId('chain-confirm').click();
  await page.getByTestId('chain-results').click();
  await expect(page).toHaveURL(/\/results\?/);
  expect(new URL(page.url()).searchParams.get('total')).toBe('2');
});

test('leaving the Quiz during the last answer stays on the menu', async ({ page }) => {
  test.fail(true, 'fixed in plan step 1.3 (speech lifecycle): a pending answer still navigates');
  await page.goto('/english/unit1/quiz');
  await answerQuiz(page, 2, { total: 3 });
  await expect(page.getByTestId('score-progress')).toContainText('3/3');
  const word = await page.getByTestId('quiz-question').getAttribute('data-word');
  const option = page.locator(`[data-testid="quiz-option"][data-word="${word}"]`);
  await option.click();
  await option.click();
  await page.getByTestId('header-back').click();
  await expect(page).toHaveURL('/english/unit1');
  // The answer's delays add up to about 2 s.
  await page.waitForTimeout(3000);
  await expect(page).toHaveURL('/english/unit1');
});

test('Math Learn draws its first problem without SVG errors', async ({ page }) => {
  test.fail(true, 'fixed in plan step 1.6 (synchronous init): first render uses 0 + 0');
  await page.goto('/math/learn/addition');
  await expect(page.getByTestId('numpad-confirm')).toBeVisible();
});

test('results with total=0 go back to the menu', async ({ page }) => {
  test.fail(true, 'fixed in plan step 1.7 (results.ts): today the page stays blank');
  await page.goto('/english/unit1/results?correct=0&total=0');
  await expect(page).toHaveURL('/english/unit1', { timeout: 2000 });
});

test.describe('a word present in two categories', () => {
  const shared = category('unit1').words[0];
  const fixture: Category[] = [
    { id: 'alpha', name: 'Alpha', icon: '🅰️', words: [shared, category('unit1').words[1]] },
    { id: 'beta', name: 'Beta', icon: '🅱️', words: [shared, category('unit2').words[0]] },
  ];
  test.use({ storage: { ...MINIMAL_SETTINGS } });

  test('is selected once in the custom picker', async ({ page }) => {
    test.fail(true, 'fixed in plan step 1.2 (word ids): the word is stored twice');
    await page.route('**/words.json', (route) => route.fulfill({ json: fixture }));
    await page.goto('/english/custom');
    await page.locator('[data-testid="picker-category"][data-category="alpha"]').click();
    await page.locator(`[data-testid="picker-word"][data-word="${shared.en}"]`).check();
    await expect(page.getByTestId('picker-confirm')).toContainText('1 slovíčko');
    await page.getByTestId('picker-confirm').click();
    await page.getByTestId('menu-learn').click();
    await expect(page.getByTestId('learn-card')).toHaveCount(1);
  });
});
