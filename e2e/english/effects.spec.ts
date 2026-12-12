import { audioLog, effectLog, expect, synthLog, test } from '../fixtures';
import { expectRound, matchPexeso, skipPause } from '../play';
import type { Page } from '@playwright/test';

/**
 * Feedback is a sound effect (src/lib/audio/effects.ts), never a spoken phrase:
 * no system audio file is played and Web Speech says nothing.
 */
async function expectNoPhrases(page: Page): Promise<void> {
  expect((await audioLog(page)).filter((path) => !path.startsWith('/audio/words/'))).toEqual([]);
  expect(await synthLog(page)).toEqual([]);
}

/** Answers the open Quiz question right or wrong (first tap previews, the second confirms). */
async function answerQuestion(page: Page, right: boolean): Promise<string> {
  const word = (await page.getByTestId('quiz-question').getAttribute('data-word')) ?? '';
  const options = page.getByTestId('quiz-option');
  const option = right
    ? page.locator(`[data-testid="quiz-option"][data-word="${word}"]`)
    : options.and(page.locator(`:not([data-word="${word}"])`)).first();
  await option.click();
  await option.click();
  await expect(option).toHaveClass(right ? /correct/ : /wrong/);
  return word;
}

test('Quiz: right and wrong answers play their effects; a wrong one still says the word', async ({
  page,
}) => {
  await page.goto('/1/english/unit1/quiz');
  await expectRound(page, 1, 3);
  await answerQuestion(page, true);
  await skipPause(page);
  await expect.poll(() => effectLog(page)).toEqual(['correct']);

  await expectRound(page, 2, 3);
  const asked = await answerQuestion(page, false);
  // The right word is named calmly, in its own colour: "😕 Správně je: PEN".
  const right = (
    (await page.locator(`[data-testid="quiz-option"][data-word="${asked}"]`).textContent()) ?? ''
  )
    .replace('🔊', '')
    .trim();
  await expect(page.getByTestId('quiz-feedback')).toHaveText(`😕 Správně je: ${right}`);
  const before = (await audioLog(page)).length;
  await skipPause(page);
  await expect.poll(() => effectLog(page)).toEqual(['correct', 'wrong']);
  // Czech is the primary language, so the right answer is said in English after the effect,
  // before the next question is read.
  await expectRound(page, 3, 3);
  const next = (await page.getByTestId('quiz-question').getAttribute('data-word')) ?? '';
  await expect
    .poll(async () => (await audioLog(page)).slice(before))
    .toEqual([`/audio/words/${asked}_en.mp3`, `/audio/words/${next}_cs.mp3`]);
  await expectNoPhrases(page);
});

test('Pexeso: every pair found plays the correct effect, the results the fanfare', async ({
  page,
}) => {
  await page.goto('/1/english/unit1/pexeso');
  await expect(page.getByTestId('pexeso-card')).toHaveCount(8);
  await matchPexeso(page);
  await expect(page).toHaveURL(/\/results\?/);
  await expect
    .poll(() => effectLog(page))
    .toEqual(['correct', 'correct', 'correct', 'correct', 'finish']);
  await expectNoPhrases(page);
});

for (const query of ['correct=10&total=10', 'correct=3&total=10']) {
  test(`Results play one fanfare for every medal (${query})`, async ({ page }) => {
    await page.goto(`/1/english/unit1/results?${query}`);
    await expect(page.getByTestId('done-medal')).toBeVisible();
    await expect.poll(() => effectLog(page)).toEqual(['finish']);
    await expectNoPhrases(page);
  });
}
