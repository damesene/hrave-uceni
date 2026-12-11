import { audioLog, expect, test } from '../fixtures';
import { answerQuiz, skipPause } from '../play';

/**
 * Plan step 1.3: nothing a game started (speech, delays) acts after the game is
 * left. The fixture's page clock lets the test jump a minute ahead instead of
 * waiting: any pending delay, however long, has fired by then.
 */

test('leaving the Quiz during the last answer stays on the menu', async ({ page }) => {
  await page.goto('/1/english/unit1/quiz');
  await answerQuiz(page, 2, { total: 3 });
  await expect(page.getByTestId('score-progress')).toContainText('3/3');
  const word = await page.getByTestId('quiz-question').getAttribute('data-word');
  const option = page.locator(`[data-testid="quiz-option"][data-word="${word}"]`);
  await option.click();
  await option.click();
  await page.getByTestId('header-back').click();
  await expect(page).toHaveURL('/1/english/unit1');
  await page.clock.fastForward(60_000);
  await expect(page).toHaveURL('/1/english/unit1');
});

test('leaving True/False during the last answer stays on the menu and stays quiet', async ({
  page,
}) => {
  await page.goto('/1/english/unit1/truefalse');
  for (const n of [1, 2]) {
    await expect(page.getByTestId('score-progress')).toContainText(`${n}/3`);
    await page.getByTestId('truefalse-true').click();
    await expect(page.getByTestId('truefalse-true')).toBeDisabled();
    await skipPause(page);
  }
  await expect(page.getByTestId('score-progress')).toContainText('3/3');
  await page.getByTestId('truefalse-true').click();
  await page.getByTestId('header-back').click();
  await expect(page).toHaveURL('/1/english/unit1');
  const played = (await audioLog(page)).length;
  await page.clock.fastForward(60_000);
  await expect(page).toHaveURL('/1/english/unit1');
  expect(await audioLog(page)).toHaveLength(played);
});
