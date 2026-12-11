import { customSelection, category } from '../data';
import { audioLog, effectLog, expect, say, test, failRecognition } from '../fixtures';
import { answerQuiz, answerTrueFalse, matchPexeso, skipPause, sortChain } from '../play';

/**
 * One play-through per finishing English game (plan step 0.8), with the minimal
 * game sizes seeded by the fixture: 3 words, 3 pairs, chain of 2.
 */

test('Learn speaks Czech, then English', { tag: '@touch' }, async ({ page }) => {
  const word = category('unit1').words[0];
  await page.goto('/1/english/unit1/learn');
  const card = page.locator(`[data-testid="learn-card"][data-word="${word.id}"]`);
  await card.click();
  // The pause between the two languages.
  await skipPause(page);
  await expect(card).not.toHaveClass(/speaking/);
  const played = await audioLog(page);
  expect(played.slice(-2)).toEqual([
    expect.stringMatching(/^\/audio\/words\/.+_cs\.mp3$/),
    expect.stringMatching(/^\/audio\/words\/.+_en\.mp3$/),
  ]);
});

test('Quiz: all answers right', { tag: '@touch' }, async ({ page }) => {
  await page.goto('/1/english/unit1/quiz');
  await answerQuiz(page, 3);
  await expect(page).toHaveURL('/1/english/unit1/results?correct=3&total=3');
  await expect(page.getByTestId('results-medal')).toHaveText('🥇');
});

test('Quiz: one wrong answer', async ({ page }) => {
  await page.goto('/1/english/unit1/quiz');
  await answerQuiz(page, 3, { wrong: [2] });
  await expect(page).toHaveURL('/1/english/unit1/results?correct=2&total=3');
  await expect(page.getByTestId('results-medal')).toHaveText('🥈');
});

test('True/False: one wrong answer', async ({ page }) => {
  await page.goto('/1/english/unit1/truefalse');
  await answerTrueFalse(page, 3, [1]);
  await expect(page).toHaveURL('/1/english/unit1/results?correct=2&total=3');
  await expect(page.getByTestId('results-medal')).toHaveText('🥈');
});

test('True/False: all answers right', { tag: '@touch' }, async ({ page }) => {
  await page.goto('/1/english/unit1/truefalse');
  await answerTrueFalse(page, 3);
  await expect(page).toHaveURL('/1/english/unit1/results?correct=3&total=3');
});

test('Pexeso: all pairs found', { tag: '@touch' }, async ({ page }) => {
  await page.goto('/1/english/unit1/pexeso');
  await expect(page.getByTestId('pexeso-card')).toHaveCount(8);
  await matchPexeso(page);
  await expect(page).toHaveURL(
    /\/english\/unit1\/results\?correct=4&total=4&time=\d+&mode=pexeso$/,
  );
  await expect(page.getByTestId('results-text')).toContainText('Všech 4 párů');
});

test('Memory Chain: sorted by drag and drop', { tag: '@touch' }, async ({ page }) => {
  await page.goto('/1/english/unit1/chain');
  await expect(page.getByTestId('chain-memorize-card')).toHaveCount(2);
  await sortChain(page);
  await page.getByTestId('chain-confirm').click();
  await expect.poll(() => effectLog(page)).toEqual(['correct']);
  await page.getByTestId('chain-results').click();
  await expect(page).toHaveURL(
    /\/english\/unit1\/results\?correct=\d+&total=\d+&time=\d+&mode=chain$/,
  );
  // A sorted chain is all correct, out of the cards actually played (2 in the minimal settings).
  const params = new URL(page.url()).searchParams;
  expect(params.get('correct')).toBe('2');
  expect(params.get('total')).toBe('2');
  await expect(page.getByTestId('results-text')).toContainText('Správné pořadí');
});

// Fixed in 1.7: the total used to be hard-coded to 3.
test('Memory Chain results count the cards actually played', async ({ page }) => {
  // No sorting needed: the total is right whatever the order.
  await page.goto('/1/english/unit1/chain');
  await expect(page.getByTestId('chain-memorize-card')).toHaveCount(2);
  await page.getByTestId('chain-start').click();
  await page.getByTestId('chain-confirm').click();
  await page.getByTestId('chain-results').click();
  await expect(page).toHaveURL(/\/results\?/);
  expect(new URL(page.url()).searchParams.get('total')).toBe('2');
});

test('Speech: every word said right', { tag: '@touch' }, async ({ page }) => {
  await page.goto('/1/english/unit1/speech');
  for (let i = 1; i <= 3; i++) {
    await expect(page.getByTestId('score-progress')).toContainText(`${i}/3`);
    await expect(page.getByTestId('speech-mic')).toBeEnabled();
    const word = await page.getByTestId('speech-card').getAttribute('data-answer');
    await page.getByTestId('speech-mic').click();
    await say(page, 'something else', word ?? '');
    await expect(page.getByTestId('speech-mic')).toBeDisabled();
    await skipPause(page);
  }
  await expect(page).toHaveURL('/1/english/unit1/results?correct=3&total=3');
});

test('Speech: a wrong word can be retried', async ({ page }) => {
  await page.goto('/1/english/unit1/speech');
  await expect(page.getByTestId('speech-mic')).toBeEnabled();
  const word = await page.getByTestId('speech-card').getAttribute('data-answer');
  await page.getByTestId('speech-mic').click();
  await say(page, 'definitely not it');
  await skipPause(page);
  // The wrong effect, then the word itself (no spoken phrase in between).
  await expect(page.getByTestId('speech-retry')).toBeVisible();
  expect(await effectLog(page)).toEqual(['wrong']);
  const id = category('unit1').words.find((w) => w.en === word)?.id;
  expect((await audioLog(page)).at(-1)).toBe(`/audio/words/${id}_en.mp3`);
  // Retrying starts listening right away.
  await page.getByTestId('speech-retry').click();
  await expect(page.getByTestId('speech-mic')).toBeDisabled();
  await say(page, word ?? '');
  await skipPause(page);
  await expect.poll(() => effectLog(page)).toEqual(['wrong', 'correct']);
  await expect(page.getByTestId('score-progress')).toContainText('2/3');
});

// A browser with the API but no recognition service fails with 'network' (or
// 'service-not-allowed') on the first try: the game says it is not supported.
for (const error of ['network', 'service-not-allowed']) {
  test(`Speech: '${error}' means the browser does not support recognition`, async ({ page }) => {
    await page.goto('/1/english/unit1/speech');
    await page.getByTestId('speech-mic').click();
    await failRecognition(page, error);
    await expect(page.getByTestId('speech-unsupported')).toContainText(
      'Tvůj prohlížeč nepodporuje rozpoznávání řeči.',
    );
  });
}

test("Speech: 'network' while offline asks to try again", async ({ page, context }) => {
  await page.goto('/1/english/unit1/speech');
  await page.getByTestId('speech-mic').click();
  await context.setOffline(true);
  await failRecognition(page, 'network');
  await expect(page.getByTestId('speech-feedback')).toContainText('Chybí připojení k internetu');
  await expect(page.getByTestId('speech-unsupported')).toHaveCount(0);
  await expect(page.getByTestId('speech-mic')).toBeEnabled();
  await context.setOffline(false);
});

test.describe('custom selection', () => {
  test.use({ storage: customSelection(category('unit2').words.slice(0, 3)) });

  test('Quiz results stay in the custom selection', async ({ page }) => {
    await page.goto('/1/english/custom/quiz');
    // No minimal settings here: the default game size covers all 3 words.
    await answerQuiz(page, 3);
    await expect(page).toHaveURL('/1/english/custom/results?correct=3&total=3');
  });
});
