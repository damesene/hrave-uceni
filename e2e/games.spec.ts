import { customSelection, category } from './data';
import {
  audioLog,
  effectLog,
  expect,
  gradeStorage,
  MINIMAL_SETTINGS,
  say,
  test,
  failRecognition,
} from './fixtures';
import {
  answerQuiz,
  answerTrueFalse,
  matchPexeso,
  setRange,
  sortChain,
  typeNumber,
  weigh,
} from './play';

/**
 * One play-through per finishing game (plan step 0.8), with the minimal
 * game sizes seeded by the fixture: 3 words, 3 pairs, chain of 2, 3 math tasks,
 * 1 cauldron round, 3 train stops.
 */

test('Learn speaks Czech, then English', async ({ page }) => {
  const word = category('unit1').words[0];
  await page.goto('/1/english/unit1/learn');
  const card = page.locator(`[data-testid="learn-card"][data-word="${word.id}"]`);
  await card.click();
  await expect(card).not.toHaveClass(/speaking/);
  const played = await audioLog(page);
  expect(played.slice(-2)).toEqual([
    expect.stringMatching(/^\/audio\/words\/.+_cs\.mp3$/),
    expect.stringMatching(/^\/audio\/words\/.+_en\.mp3$/),
  ]);
});

test('Quiz: all answers right', async ({ page }) => {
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

test('True/False: all answers right', async ({ page }) => {
  await page.goto('/1/english/unit1/truefalse');
  await answerTrueFalse(page, 3);
  await expect(page).toHaveURL('/1/english/unit1/results?correct=3&total=3');
});

test('Pexeso: all pairs found', async ({ page }) => {
  await page.goto('/1/english/unit1/pexeso');
  await expect(page.getByTestId('pexeso-card')).toHaveCount(8);
  await matchPexeso(page);
  await expect(page).toHaveURL(
    /\/english\/unit1\/results\?correct=4&total=4&time=\d+&mode=pexeso$/,
  );
  await expect(page.getByTestId('results-text')).toContainText('Všech 4 párů');
});

test('Memory Chain: sorted by drag and drop', async ({ page }) => {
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

test('Speech: every word said right', async ({ page }) => {
  await page.goto('/1/english/unit1/speech');
  for (let i = 1; i <= 3; i++) {
    await expect(page.getByTestId('score-progress')).toContainText(`${i}/3`);
    await expect(page.getByTestId('speech-mic')).toBeEnabled();
    const word = await page.getByTestId('speech-card').getAttribute('data-answer');
    await page.getByTestId('speech-mic').click();
    await say(page, 'something else', word ?? '');
    await expect(page.getByTestId('speech-mic')).toBeDisabled();
  }
  await expect(page).toHaveURL('/1/english/unit1/results?correct=3&total=3');
});

test('Speech: a wrong word can be retried', async ({ page }) => {
  await page.goto('/1/english/unit1/speech');
  await expect(page.getByTestId('speech-mic')).toBeEnabled();
  const word = await page.getByTestId('speech-card').getAttribute('data-answer');
  await page.getByTestId('speech-mic').click();
  await say(page, 'definitely not it');
  // The wrong effect, then the word itself (no spoken phrase in between).
  await expect(page.getByTestId('speech-retry')).toBeVisible();
  expect(await effectLog(page)).toEqual(['wrong']);
  const id = category('unit1').words.find((w) => w.en === word)?.id;
  expect((await audioLog(page)).at(-1)).toBe(`/audio/words/${id}_en.mp3`);
  // Retrying starts listening right away.
  await page.getByTestId('speech-retry').click();
  await expect(page.getByTestId('speech-mic')).toBeDisabled();
  await say(page, word ?? '');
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

for (const kind of ['addition', 'subtraction', 'mixed']) {
  test(`Pyramid ${kind}: every cell right`, async ({ page }) => {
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
  });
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

test.describe('Pyramid up to 100', () => {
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
    test(`${kind}: every answer right`, async ({ page }) => {
      await page.goto(`/1/math/learn/${kind}`);
      for (let i = 0; i < 3; i++) {
        await expect(page.getByTestId('numpad-confirm')).toBeVisible();
        await expect(page.getByTestId('math-round')).toHaveText(`${i + 1} / 3`);
        const answer = await page.getByTestId('mathlearn-problem').getAttribute('data-answer');
        await typeNumber(page, answer ?? '');
        await expect(page.getByTestId('numpad-confirm')).toBeHidden();
      }
      await expect(page.getByTestId('done-score')).toHaveText('3 / 3');
    });
  }
});

test('Cauldron: the right amount', async ({ page }) => {
  await page.goto('/1/math/cauldron');
  await page.getByTestId('menu-play').click();
  const game = page.getByTestId('cauldron');
  await expect(game).toHaveAttribute('data-phase', 'playing');
  await weigh(page, Number(await game.getAttribute('data-answer')));
  await page.getByTestId('cauldron-brew').click();
  await expect.poll(() => effectLog(page)).toEqual(['correct']);
  await expect(page.getByTestId('done-score')).toHaveText('1 / 1');
  await expect.poll(() => effectLog(page)).toEqual(['correct', 'finish']);
});

// Nothing weighed: Enter is no brew, so it stays with the focused spoon and weighs.
test('Cauldron: Enter on a focused spoon with nothing weighed adds to the scale', async ({
  page,
}) => {
  await page.goto('/1/math/cauldron');
  await page.getByTestId('menu-play').click();
  await expect(page.getByTestId('cauldron')).toHaveAttribute('data-phase', 'playing');
  await page.getByTestId('spoon-1').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('cauldron-measured')).toHaveText('1');
});

test('Train: every stop right', async ({ page }) => {
  await page.goto('/1/math/train');
  await page.getByTestId('menu-play').click();
  const game = page.getByTestId('train');
  for (let i = 0; i < 3; i++) {
    await expect(game).toHaveAttribute('data-phase', 'playing');
    await expect(page.getByTestId('math-round')).toHaveText(`${i + 1} / 3`);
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
