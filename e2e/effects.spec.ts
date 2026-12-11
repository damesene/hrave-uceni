import { audioLog, effectLog, expect, synthLog, test } from './fixtures';
import { matchPexeso, typeNumber } from './play';
import type { Page } from '@playwright/test';

/**
 * Feedback is a sound effect (src/lib/audio/effects.ts), never a spoken phrase:
 * no system audio file is played and Web Speech says nothing.
 */
async function expectNoPhrases(page: Page): Promise<void> {
  expect((await audioLog(page)).filter((path) => !path.startsWith('/audio/words/'))).toEqual([]);
  expect(await synthLog(page)).toEqual([]);
}

/** A different answer than `answer`, with no more digits. */
const wrongAnswer = (answer: string) => String(answer === '0' ? 1 : Number(answer) - 1);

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
  await expect(page.getByTestId('score-progress')).toContainText('1/3');
  await answerQuestion(page, true);
  await expect.poll(() => effectLog(page)).toEqual(['correct']);

  await expect(page.getByTestId('score-progress')).toContainText('2/3');
  const asked = await answerQuestion(page, false);
  const before = (await audioLog(page)).length;
  await expect.poll(() => effectLog(page)).toEqual(['correct', 'wrong']);
  // Czech is the primary language, so the right answer is said in English after the effect,
  // before the next question is read.
  await expect(page.getByTestId('score-progress')).toContainText('3/3');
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
    await expect(page.getByTestId('results-medal')).toBeVisible();
    await expect.poll(() => effectLog(page)).toEqual(['finish']);
    await expectNoPhrases(page);
  });
}

test('Math Learn: right, wrong, right, then the fanfare on the done screen', async ({ page }) => {
  await page.goto('/1/math/learn/addition');
  const expected = ['correct', 'wrong', 'correct'];
  for (let i = 0; i < 3; i++) {
    await expect(page.getByTestId('numpad-confirm')).toBeVisible();
    await expect(page.getByTestId('math-round')).toHaveText(`${i + 1} / 3`);
    const answer = (await page.getByTestId('mathlearn-problem').getAttribute('data-answer')) ?? '';
    await typeNumber(page, expected[i] === 'wrong' ? wrongAnswer(answer) : answer);
    await expect.poll(() => effectLog(page)).toEqual(expected.slice(0, i + 1));
  }
  await expect(page.getByTestId('done-score')).toHaveText('2 / 3');
  await expect.poll(() => effectLog(page)).toEqual([...expected, 'finish']);
});

test('Pyramid: a wrong cell plays the wrong effect, the solved pyramid the fanfare', async ({
  page,
}) => {
  await page.goto('/1/math/pyramids/addition');
  const cells = page.getByTestId('pyramid-cell');
  await expect(cells.first()).toBeVisible();
  const count = await cells.count();
  const first = (await cells.first().getAttribute('data-answer')) ?? '';
  for (let i = 0; i < count; i++) {
    await cells.nth(i).click();
    const answer = (await cells.nth(i).getAttribute('data-answer')) ?? '';
    await typeNumber(page, i === 0 ? wrongAnswer(answer) : answer);
  }
  await page.getByTestId('pyramid-check').click();
  await expect(cells.first()).toHaveClass(/wrong/);
  await expect.poll(() => effectLog(page)).toEqual(['wrong']);

  // The wrong cell is selected again: its first digit replaces the old input.
  await typeNumber(page, first);
  await page.getByTestId('pyramid-check').click();
  await expect(page.getByTestId('done-screen')).toBeVisible();
  await expect.poll(() => effectLog(page)).toEqual(['wrong', 'finish']);
});
