import { customSelection, category } from '../data';
import {
  audioLog,
  effectLog,
  expect,
  say,
  test,
  failRecognition,
  MINIMAL_SETTINGS,
} from '../fixtures';
import {
  expectRound,
  answerQuiz,
  answerTrueFalse,
  matchPexeso,
  skipPause,
  sortChain,
  expectPills,
} from '../play';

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
  await expect(page).toHaveURL('/1/english/unit1/results?correct=3&total=3&game=quiz');
  await expect(page.getByTestId('done-medal')).toHaveText('🥇');
});

test('Quiz: one wrong answer', async ({ page }) => {
  await page.goto('/1/english/unit1/quiz');
  await answerQuiz(page, 3, { wrong: [2] });
  await expect(page).toHaveURL('/1/english/unit1/results?correct=2&total=3&game=quiz');
  await expect(page.getByTestId('done-medal')).toHaveText('🥈');
});

test('True/False: one wrong answer', async ({ page }) => {
  await page.goto('/1/english/unit1/truefalse');
  await answerTrueFalse(page, 3, [1]);
  await expect(page).toHaveURL('/1/english/unit1/results?correct=2&total=3&game=truefalse');
  await expect(page.getByTestId('done-medal')).toHaveText('🥈');
});

test('True/False: the pressed button stays marked, the other out of play', async ({ page }) => {
  await page.goto('/1/english/unit1/truefalse');
  const yes = page.getByTestId('truefalse-true');
  const no = page.getByTestId('truefalse-false');
  await expect(yes).toBeEnabled();
  await no.click();
  await expect(no).toBeDisabled();
  await expect(no).toHaveAttribute('aria-pressed', 'true');
  await expect(no).toHaveClass(/chosen/);
  await expect(yes).toHaveAttribute('aria-pressed', 'false');
  await expect(yes).not.toHaveClass(/chosen/);
  // The pressed one at full strength; the other dimmed (.is-off, states.spec).
  expect(await no.evaluate((el) => getComputedStyle(el).opacity)).toBe('1');
  await expect(yes).toHaveClass(/\bis-off\b/);
  await skipPause(page);
  await expect(no).toHaveAttribute('aria-pressed', 'false');
});

// The pressed button shows the result, not its label: a wrong "Pravda" is red,
// a right "Lež" green, matching the card and the feedback.
test(
  'True/False: the pressed button is coloured by the result',
  { tag: '@touch' },
  async ({ page }) => {
    await page.addInitScript(() => (Math.random = () => 0.9));
    await page.goto('/1/english/unit1/truefalse');
    const card = page.getByTestId('truefalse-card');
    // The look at the end of its transition (the test clock holds transitions back).
    const look = (testId: string) =>
      page.getByTestId(testId).evaluate((el) => {
        for (const a of el.getAnimations()) a.finish();
        return getComputedStyle(el).borderTopColor;
      });
    const tokens = await card.evaluate((el) => {
      const resolve = (v: string) => {
        const probe = document.createElement('div');
        probe.style.border = `2px solid var(${v})`;
        el.parentElement!.append(probe);
        const colour = getComputedStyle(probe).borderTopColor;
        probe.remove();
        return colour;
      };
      return { success: resolve('--success-frame'), danger: resolve('--danger-frame') };
    });
    // Every card a false pair (random() >= 0.5 shows a decoy): "Pravda" is wrong, "Lež" right.
    for (const [i, testId, right] of [
      [1, 'truefalse-true', false],
      [2, 'truefalse-false', true],
    ] as const) {
      await expectRound(page, i, 3);
      await expect(card).toHaveAttribute('data-correct', 'false');
      await page.getByTestId(testId).click();
      await expect(page.getByTestId(testId)).toHaveClass(right ? /\bright\b/ : /\bwrong\b/);
      expect(await look(testId)).toBe(right ? tokens.success : tokens.danger);
      // Its emoji is the result, not its label.
      await expect(page.getByTestId(testId).locator('.glyph')).toHaveText(right ? '✅' : '❌');
      await expect(page.getByTestId('truefalse-feedback')).toContainText(
        right ? 'Správně' : 'Špatně',
      );
      await skipPause(page);
    }
  },
);

// A tap leaves :hover on a touch screen: the card kept a blue frame after its reading,
// on its body only (under the progress strip). Read aloud, the strip and the card
// share the purple look; afterwards both are as before the tap.
for (const [game, testId] of [
  ['truefalse', 'truefalse-card'],
  ['quiz', 'quiz-question'],
  ['speech', 'speech-card'],
] as const)
  test(
    `${game}: a card read aloud by a tap leaves no frame behind`,
    { tag: '@touch' },
    async ({ page }) => {
      // Clips of a second, so the card keeps its speaking look until the clock runs on.
      await page.addInitScript(() => {
        (window as unknown as { Audio: unknown }).Audio = class {
          src = '';
          paused = true;
          onended: (() => void) | null = null;
          onerror: (() => void) | null = null;
          play() {
            this.paused = false;
            setTimeout(() => {
              if (this.paused) return;
              this.paused = true;
              this.onended?.();
            }, 1000);
            return Promise.resolve();
          }
          pause() {
            this.paused = true;
          }
        };
      });
      await page.goto(`/1/english/unit1/${game}`);
      const card = page.getByTestId(testId);
      const strip = page.getByTestId('game-progress');
      const look = () =>
        Promise.all(
          [card, strip].map((el) =>
            el.evaluate((e) => {
              const s = getComputedStyle(e);
              return {
                frame: s.borderLeftColor,
                sides: `${s.borderRightColor} ${s.borderBottomColor}`,
                fill: s.backgroundColor,
                outline: s.outlineStyle,
              };
            }),
          ),
        );
      await expect(card).toBeVisible();
      // A game may read its first word by itself: the idle look is after that.
      await skipPause(page);
      await expect(card).not.toHaveClass(/speaking/);
      // Its colours settled: no transition left on the card or the strip.
      const settled = () =>
        Promise.all(
          [card, strip].map((el) =>
            el.evaluate((e) => e.getAnimations().filter((a) => a instanceof CSSTransition).length),
          ),
        );
      await expect.poll(settled).toEqual([0, 0]);
      const idle = await look();
      if (test.info().project.use.hasTouch) await card.tap();
      else {
        await card.click();
        await page.mouse.move(0, 0);
      }
      await expect(card).toHaveClass(/speaking/);
      await expect.poll(settled).toEqual([0, 0]);
      // The whole card in the speaking look, its strip included.
      const [cardLook, stripLook] = await look();
      expect(cardLook.frame).not.toBe(idle[0].frame);
      expect(stripLook.frame).toBe(cardLook.frame);
      expect(stripLook.fill).toBe(cardLook.fill);
      await skipPause(page);
      await expect(card).not.toHaveClass(/speaking/);
      // Transitions end at once under reduced motion, but on the next frame: poll.
      await expect.poll(look).toEqual(idle);
    },
  );

// The pressed button kept :hover after a tap on touch screens: on the next card
// it still looked chosen. Every card starts with both buttons idle.
test(
  'True/False: every card starts with both buttons idle',
  { tag: '@touch' },
  async ({ page }) => {
    await page.goto('/1/english/unit1/truefalse');
    const buttons = [page.getByTestId('truefalse-true'), page.getByTestId('truefalse-false')];
    const look = () =>
      Promise.all(
        buttons.map((b) =>
          b.evaluate((e) => {
            const s = getComputedStyle(e);
            return `${e.className.includes('chosen')} ${s.borderTopColor} ${s.backgroundColor} ${s.transform}`;
          }),
        ),
      );
    await expect(buttons[0]).toBeEnabled();
    const idle = await look();
    const touch = test.info().project.use.hasTouch;
    for (let card = 1; card <= 3; card++) {
      await expectRound(page, card, 3);
      for (const b of buttons) {
        await expect(b).toBeEnabled();
        await expect(b).toHaveAttribute('aria-pressed', 'false');
      }
      await expect.poll(look).toEqual(idle);
      // Alternate the buttons, so each is pressed and then shown again.
      const pressed = buttons[card % 2];
      if (touch) await pressed.tap();
      else {
        await pressed.click();
        await page.mouse.move(0, 0);
      }
      await expect(pressed).toHaveAttribute('aria-pressed', 'true');
      await skipPause(page);
    }
    await expect(page).toHaveURL(/\/1\/english\/unit1\/results\?/);
  },
);

// The same for the Quiz: a new question's options are all idle.
test('Quiz: every question starts with idle options', { tag: '@touch' }, async ({ page }) => {
  await page.goto('/1/english/unit1/quiz');
  const options = page.getByTestId('quiz-option');
  const touch = test.info().project.use.hasTouch;
  for (let q = 1; q <= 3; q++) {
    await expectRound(page, q, 3);
    await expect(options.first()).toBeEnabled();
    const classes = await options.evaluateAll((els) => els.map((e) => e.className));
    for (const c of classes) expect(c).not.toMatch(/\b(correct|wrong|preselected|disabled)\b/);
    const word = await page.getByTestId('quiz-question').getAttribute('data-word');
    const right = page.locator(`[data-testid="quiz-option"][data-word="${word}"]`);
    for (let i = 0; i < 2; i++) {
      if (touch) await right.tap();
      else await right.click();
    }
    await expect(right).toHaveClass(/correct/);
    await skipPause(page);
  }
  await expect(page).toHaveURL(/\/1\/english\/unit1\/results\?/);
});

// The options not chosen are out of play (.is-off, dimmed); the answer stays opaque.
// Polled: the options' opacity transition (0.01ms with reduced motion) still runs
// right after the answer.
test('Quiz: after an answer the other options are out of play', async ({ page }) => {
  await page.goto('/1/english/unit1/quiz');
  const word = await page.getByTestId('quiz-question').getAttribute('data-word');
  const right = page.locator(`[data-testid="quiz-option"][data-word="${word}"]`);
  await right.click();
  await right.click();
  await expect(right).toHaveClass(/correct/);
  await expect
    .poll(() =>
      page
        .getByTestId('quiz-option')
        .evaluateAll((els) =>
          els.map((el) => [el.classList.contains('is-off'), getComputedStyle(el).opacity]),
        ),
    )
    .toEqual(
      expect.arrayContaining([
        [false, '1'],
        [true, '0.5'],
      ]),
    );
  const states = await page
    .getByTestId('quiz-option')
    .evaluateAll((els) => els.map((el) => el.classList.contains('is-off')));
  expect(states.filter((off) => off)).toHaveLength(3);
});

test('True/False: all answers right', { tag: '@touch' }, async ({ page }) => {
  await page.goto('/1/english/unit1/truefalse');
  await answerTrueFalse(page, 3);
  await expect(page).toHaveURL('/1/english/unit1/results?correct=3&total=3&game=truefalse');
});

test('Pexeso: all pairs found', { tag: '@touch' }, async ({ page }) => {
  await page.goto('/1/english/unit1/pexeso');
  await expect(page.getByTestId('pexeso-card')).toHaveCount(8);
  await matchPexeso(page);
  await expect(page).toHaveURL(
    /\/english\/unit1\/results\?correct=4&total=4&time=\d+&mode=pexeso&game=pexeso$/,
  );
  await expect(page.getByTestId('done-label')).toHaveText('Všech 4 párů');
});

test('Memory Chain: sorted by drag and drop', { tag: '@touch' }, async ({ page }) => {
  await page.goto('/1/english/unit1/chain');
  await expect(page.getByTestId('chain-memorize-card')).toHaveCount(2);
  await sortChain(page);
  await page.getByTestId('chain-confirm').click();
  await expect.poll(() => effectLog(page)).toEqual(['correct']);
  await page.getByTestId('chain-results').click();
  await expect(page).toHaveURL(
    /\/english\/unit1\/results\?correct=\d+&total=\d+&time=\d+&mode=chain&game=chain$/,
  );
  // A sorted chain is all correct, out of the cards actually played (2 in the minimal settings).
  const params = new URL(page.url()).searchParams;
  expect(params.get('correct')).toBe('2');
  expect(params.get('total')).toBe('2');
  await expect(page.getByTestId('done-label')).toHaveText('Správné pořadí');
});

// Fixed in 1.7: the total used to be hard-coded to 3.
test('Memory Chain results count the cards actually played', async ({ page }) => {
  // No sorting needed: the total is right whatever the order.
  await page.goto('/1/english/unit1/chain');
  await expect(page.getByTestId('chain-memorize-card')).toHaveCount(2);
  // The steps mark where the child is: remember first, then sort.
  const current = page.getByTestId('chain-steps').locator('[aria-current="step"]');
  await expect(current).toHaveText('👀 Zapamatuj');
  await page.getByTestId('chain-start').click();
  await expect(current).toHaveText('🔀 Seřaď');
  await page.getByTestId('chain-confirm').click();
  await page.getByTestId('chain-results').click();
  await expect(page).toHaveURL(/\/results\?/);
  expect(new URL(page.url()).searchParams.get('total')).toBe('2');
});

test('Speech: every word said right', { tag: '@touch' }, async ({ page }) => {
  await page.goto('/1/english/unit1/speech');
  for (let i = 1; i <= 3; i++) {
    await expectRound(page, i, 3);
    await expect(page.getByTestId('speech-mic')).toBeEnabled();
    const word = await page.getByTestId('speech-card').getAttribute('data-answer');
    await page.getByTestId('speech-mic').click();
    await say(page, 'something else', word ?? '');
    await expect(page.getByTestId('speech-mic')).toBeDisabled();
    await skipPause(page);
  }
  await expect(page).toHaveURL('/1/english/unit1/results?correct=3&total=3&game=speech');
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
  await expectPills(page, ['wrong', 'future', 'future']);
  const id = category('unit1').words.find((w) => w.en === word)?.id;
  expect((await audioLog(page)).at(-1)).toBe(`/audio/words/${id}_en.mp3`);
  // Retrying starts listening right away.
  await page.getByTestId('speech-retry').click();
  await expect(page.getByTestId('speech-mic')).toBeDisabled();
  await say(page, word ?? '');
  await skipPause(page);
  await expect.poll(() => effectLog(page)).toEqual(['wrong', 'correct']);
  await expectRound(page, 2, 3);
  // Right on the retry: the first try counts.
  await expectPills(page, ['wrong', 'current', 'future']);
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
    await expect(page).toHaveURL('/1/english/custom/results?correct=3&total=3&game=quiz');
  });
});

// CLAUDE.md: the primary-language word is --word-primary, the other language --text.
for (const primary of ['cs', 'en'] as const)
  test.describe(`primary language ${primary}`, () => {
    test.use({ storage: { ...MINIMAL_SETTINGS, 'hrave-uceni:primary-language': primary } });
    const flag = primary === 'cs' ? '🇨🇿' : '🇬🇧';

    test('Pexeso: the primary-language cards in the primary colour', async ({ page }) => {
      await page.goto('/1/english/unit1/pexeso');
      await expect(page.getByTestId('pexeso-card')).toHaveCount(8);
      const cards = await page.getByTestId('pexeso-card').evaluateAll((els) => {
        const probe = document.createElement('span');
        probe.style.color = 'var(--word-primary)';
        document.body.append(probe);
        const orange = getComputedStyle(probe).color;
        probe.remove();
        return els.map((el) => ({
          flag: el.querySelector('.pex-flag')!.textContent!.trim(),
          orange: getComputedStyle(el.querySelector('.pex-word')!).color === orange,
        }));
      });
      expect(cards).toHaveLength(8);
      for (const card of cards) expect(card.orange, card.flag).toBe(card.flag === flag);
    });

    test('Memory Chain: the primary words in the primary colour, the cards to sort not', async ({
      page,
    }) => {
      await page.goto('/1/english/unit1/chain');
      await expect(page.getByTestId('chain-memorize-card')).toHaveCount(2);
      const color = await page.evaluate(() => {
        const probe = document.createElement('span');
        probe.style.color = 'var(--word-primary)';
        document.body.append(probe);
        const value = getComputedStyle(probe).color;
        probe.remove();
        return value;
      });
      for (const text of await page.getByTestId('chain-memorize-card').locator('.card-text').all())
        await expect(text).toHaveCSS('color', color);
      await page.getByTestId('chain-start').click();
      await expect(page.getByTestId('chain-sort-card')).toHaveCount(2);
      for (const text of await page.getByTestId('chain-sort-card').locator('.card-text').all())
        await expect(text).not.toHaveCSS('color', color);
      // The end screen: each card's primary word in the primary colour, the other not.
      await page.getByTestId('chain-confirm').click();
      await skipPause(page);
      const primary = page.locator('.original-reveal .card-primary');
      await expect(primary).toHaveCount(2);
      for (const text of await primary.all()) await expect(text).toHaveCSS('color', color);
      for (const text of await page.locator('.original-reveal .card-text').all())
        await expect(text).not.toHaveCSS('color', color);
      // The child's order beside it: target-language words, not in the primary colour.
      const result = page.locator('.chain-card.result .card-text');
      await expect(result).toHaveCount(2);
      for (const text of await result.all()) await expect(text).not.toHaveCSS('color', color);
    });
  });
