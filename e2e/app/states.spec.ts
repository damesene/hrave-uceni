import type { Locator, Page } from '@playwright/test';
import { expect, gradeStorage, MINIMAL_SETTINGS, say, test } from '../fixtures';
import { clockTask, skipPause, twelve, typeNumber } from '../play';

/*
 * Right and wrong (global.css .is-right, .is-wrong): every element that carries
 * one of the classes, in every game, is checked here. It must carry the class
 * and look exactly as the shared rule draws it (a probe with the class beside
 * it, so subject and theme are the same). A game that drops the class or draws
 * the state its own way fails. tokens.test.ts counts the bindings per component,
 * so a new element with the class needs a row here. The read-aloud look:
 * motion.spec (all eight games).
 */

type State = 'right' | 'wrong';

async function expectState(target: Locator, state: State): Promise<void> {
  await expect(target).toHaveClass(new RegExp(`\\bis-${state}\\b`));
  await expect(target).not.toHaveClass(/\bspeaking\b/);
  const differences = () =>
    target.evaluate((el, state) => {
      // The look at the end of its transition (the test clock holds transitions back).
      for (const a of el.getAnimations()) a.finish();
      const probe = document.createElement('div');
      probe.className = `is-${state}`;
      // Width only: an inline colour or style would win over the class.
      probe.style.cssText = 'position: absolute; visibility: hidden; border-width: 3px;';
      el.parentElement!.append(probe);
      const [mine, shared] = [getComputedStyle(el), getComputedStyle(probe)];
      const diff = (['border-top-color', 'background-color'] as const)
        .map((p) => [p, mine.getPropertyValue(p), shared.getPropertyValue(p)])
        .filter(([, a, b]) => a !== b)
        .map(([p, a, b]) => `${p}: ${a} (shared: ${b})`);
      probe.remove();
      return diff;
    }, state);
  await expect.poll(differences).toEqual([]);
}

/**
 * Holds the page clock, so a state that lasts a pause (a wrong Pexeso pair)
 * stays while it is measured; skipPause still runs it on.
 */
async function hold(page: Page): Promise<void> {
  const now = await page.evaluate(() => Date.now());
  try {
    await page.clock.pauseAt(now + 50);
  } catch (error) {
    // Under load the page time can pass now + 50 before the call lands: pauseAt has
    // paused the clock already and only refuses to move it back, which is all we need.
    if (!String(error).includes('to the past')) throw error;
  }
}

/** A digit that is not `answer`. */
const other = (answer: string | null) => (answer === '1' ? '2' : '1');

test.describe('English', () => {
  test('Quiz: a wrong answer, the options and the question card', async ({ page }) => {
    await page.goto('/1/english/unit1/quiz');
    const word = await page.getByTestId('quiz-question').getAttribute('data-word');
    const wrong = page.locator(`[data-testid="quiz-option"]:not([data-word="${word}"])`).first();
    await wrong.click();
    await hold(page);
    await wrong.click();
    await expectState(wrong, 'wrong');
    await expectState(page.locator(`[data-testid="quiz-option"][data-word="${word}"]`), 'right');
    await expectState(page.getByTestId('quiz-question'), 'wrong');
  });

  test('Quiz: a right answer, the question card', async ({ page }) => {
    await page.goto('/1/english/unit1/quiz');
    const word = await page.getByTestId('quiz-question').getAttribute('data-word');
    const right = page.locator(`[data-testid="quiz-option"][data-word="${word}"]`);
    await right.click();
    await hold(page);
    await right.click();
    await expectState(page.getByTestId('quiz-question'), 'right');
  });

  test('True/False: each button pressed, and the card', async ({ page }) => {
    await page.goto('/1/english/unit1/truefalse');
    const card = page.getByTestId('truefalse-card');
    // The first card answered with Pravda, the second with Lež.
    for (const [round, button, says] of [
      [1, 'truefalse-true', true],
      [2, 'truefalse-false', false],
    ] as const) {
      await expect(page.getByTestId(button)).toBeEnabled();
      const state =
        ((await card.getAttribute('data-correct')) === 'true') === says ? 'right' : 'wrong';
      await hold(page);
      await page.getByTestId(button).click();
      await expectState(page.getByTestId(button), state);
      await expectState(card, state);
      if (round === 1) await skipPause(page);
    }
  });

  test('Speech: the card', async ({ page }) => {
    await page.goto('/1/english/unit1/speech');
    await expect(page.getByTestId('speech-mic')).toBeEnabled();
    await page.getByTestId('speech-mic').click();
    await hold(page);
    await say(page, 'definitely not it');
    await skipPause(page);
    await expectState(page.getByTestId('speech-card'), 'wrong');
  });

  test('Speech: the card, right', async ({ page }) => {
    await page.goto('/1/english/unit1/speech');
    await expect(page.getByTestId('speech-mic')).toBeEnabled();
    const word = await page.getByTestId('speech-card').getAttribute('data-answer');
    await page.getByTestId('speech-mic').click();
    await hold(page);
    await say(page, word ?? '');
    await expectState(page.getByTestId('speech-card'), 'right');
  });

  test('Pexeso: a pair, wrong then right', async ({ page }) => {
    await page.goto('/1/english/unit1/pexeso');
    const cards = page.getByTestId('pexeso-card');
    await expect(cards).toHaveCount(8);
    const pairs = await cards.evaluateAll((all) => all.map((c) => c.getAttribute('data-pair')));
    await hold(page);
    await cards.nth(0).click();
    await cards.nth(pairs.findIndex((p) => p !== pairs[0])).click();
    // The pair shows a second, then turns red for a moment (Pexeso.svelte).
    await page.clock.runFor(1100);
    await expectState(cards.nth(0).locator('.pexeso-card-back'), 'wrong');
    await skipPause(page);
    const pair = page.locator(`[data-testid="pexeso-card"][data-pair="${pairs[0]}"]`);
    await pair.nth(0).click();
    await pair.nth(1).click();
    await page.clock.runFor(700);
    await expectState(pair.nth(0).locator('.pexeso-card-back'), 'right');
  });

  test.describe('three cards', () => {
    test.use({ storage: { ...MINIMAL_SETTINGS, ...gradeStorage('1', { 'en:max-chain': '3' }) } });
    test('Memory Chain: the cards checked', async ({ page }) => {
      await page.goto('/1/english/unit1/chain');
      await expect(page.getByTestId('chain-memorize-card')).toHaveCount(3);
      const order = await page
        .getByTestId('chain-memorize-card')
        .evaluateAll((all) => all.map((c) => c.getAttribute('data-word')));
      await page.getByTestId('chain-start').click();
      const sorted = page.getByTestId('chain-sort-card');
      await expect(sorted).toHaveCount(3);
      // The first card in place, the other two swapped: one right, two wrong.
      const target = [order[0], order[2], order[1]];
      for (let to = 0; to < 3; to++) {
        const now = await sorted.evaluateAll((all) => all.map((c) => c.getAttribute('data-word')));
        const from = now.indexOf(target[to]);
        if (from !== to) await sorted.nth(from).dragTo(sorted.nth(to));
        await expect(sorted.nth(to)).toHaveAttribute('data-word', target[to]!);
      }
      await hold(page);
      await page.getByTestId('chain-confirm').click();
      await expectState(page.locator('.chain-card.result.is-right').first(), 'right');
      await expectState(page.locator('.chain-card.result.is-wrong').first(), 'wrong');
    });
  });
});

test.describe('Math', () => {
  for (const state of ['right', 'wrong'] as const)
    test(`Learn: the answer box, ${state}`, async ({ page }) => {
      await page.goto('/1/math/learn/addition');
      const answer = await page.getByTestId('mathlearn-problem').getAttribute('data-answer');
      await hold(page);
      await typeNumber(page, state === 'right' ? (answer ?? '') : other(answer));
      await expectState(page.locator('.answer-box'), state);
    });

  test('Pyramid: the cells, the selected one too', async ({ page }) => {
    await page.goto('/1/math/pyramids/addition');
    const cells = page.getByTestId('pyramid-cell');
    await expect(cells.first()).toBeVisible();
    const count = await cells.count();
    // The first cell right, the others wrong.
    for (let i = 0; i < count; i++) {
      await cells.nth(i).click();
      const answer = await cells.nth(i).getAttribute('data-answer');
      await typeNumber(page, i === 0 ? (answer ?? '') : other(answer));
    }
    await hold(page);
    await page.getByTestId('pyramid-check').click();
    await expectState(cells.nth(0), 'right');
    await expectState(page.locator('[data-testid="pyramid-cell"].is-wrong.selected'), 'wrong');
    await expectState(
      page.locator('[data-testid="pyramid-cell"].is-wrong:not(.selected)').first(),
      'wrong',
    );
  });

  test.describe('grade 2', () => {
    test.use({ storage: { ...MINIMAL_SETTINGS, 'hrave-uceni:grade': '2' } });
    for (const state of ['right', 'wrong'] as const)
      test(`Příklady: the answer, ${state}`, async ({ page }) => {
        await page.goto('/2/math/problems/play');
        const answer = await page.getByTestId('problems-problem').getAttribute('data-answer');
        await hold(page);
        await typeNumber(page, state === 'right' ? (answer ?? '') : other(answer));
        await expectState(page.getByTestId('problems-answer'), state);
      });
  });
});

test.describe('Prvouka', () => {
  test.use({
    storage: {
      ...MINIMAL_SETTINGS,
      'hrave-uceni:grade': '2',
      ...gradeStorage('2', {
        'world:clock-direction': 'to-words',
        'world:clock-wording': 'minutes',
      }),
    },
  });

  test('Clock: the hours field', async ({ page }) => {
    await page.goto('/2/world/clock/analog');
    const t = await clockTask(page);
    for (const d of String((twelve(t.hours) % 12) + 1))
      await page.getByTestId(`numpad-${d}`).click();
    await page.getByTestId('clock-words-minutes').click();
    await page.getByTestId('numpad-0').click();
    await hold(page);
    await page.getByTestId('numpad-confirm').click();
    await expectState(page.getByTestId('clock-words-hours'), 'wrong');
  });
});
