import type { Locator, Page } from '@playwright/test';
import { expect, gradeStorage, MINIMAL_SETTINGS, say, test } from '../fixtures';
import {
  clockTask,
  dayPartOf,
  pressDigits,
  SCHOOL_FORMS,
  schoolHour,
  skipPause,
  twelve,
  typeNumber,
} from '../play';
import {
  challengesAt,
  fakeApi,
  finishedAt,
  LOGGED_IN,
  PROFILE,
  PROGRESS,
  wallet,
} from '../accounts-fake';
import { emptyGarden } from '../../src/lib/garden/garden';
import { emptyNest } from '../../src/lib/nest/state';
import { SPELL_GAMES_TODAY } from '../../src/lib/economy/numbers';
import { fakeParentApi, loggedIn, NOON } from '../parent-fake';

/*
 * The answer states (global.css .is-empty, .is-typed, .is-chosen, .is-off,
 * .is-right, .is-wrong): every element that carries one of the classes, in
 * every game, is checked here. It must carry the class and look exactly as the
 * shared rule draws it (a probe with the class beside it, so subject and theme
 * are the same). A game that drops the class or draws the state its own way
 * fails. tokens.test.ts counts the bindings per component, so a new element
 * with a class needs a row here. The read-aloud look: motion.spec (all eight games).
 */

type State = 'right' | 'wrong' | 'chosen' | 'off' | 'typed' | 'empty' | 'wrong chosen';

/** What each state draws (the properties compared with the probe). */
const LOOK: Record<State, string[]> = {
  right: ['border-top-color', 'background-color'],
  wrong: ['border-top-color', 'background-color'],
  chosen: ['border-top-color', 'border-top-style', 'box-shadow'],
  off: ['opacity', 'box-shadow'],
  typed: ['border-top-color', 'border-top-style', 'background-color', 'color'],
  empty: ['border-top-color', 'border-top-style'],
  'wrong chosen': [
    'border-top-color',
    'background-color',
    'box-shadow',
    'outline-color',
    'outline-style',
    'outline-offset',
  ],
};

async function expectState(target: Locator, state: State): Promise<void> {
  const classes = state.split(' ').map((s) => `is-${s}`);
  for (const c of classes) await expect(target).toHaveClass(new RegExp(`\\b${c}\\b`));
  await expect(target).not.toHaveClass(/\bspeaking\b/);
  const differences = () =>
    target.evaluate(
      (el, [classes, props]) => {
        // The look at the end of its transition (the test clock holds transitions back).
        for (const a of el.getAnimations()) a.finish();
        const probe = document.createElement('div');
        probe.className = classes.join(' ');
        // Width only: an inline colour or style would win over the class.
        probe.style.cssText = 'position: absolute; visibility: hidden; border-width: 3px;';
        el.parentElement!.append(probe);
        const [mine, shared] = [getComputedStyle(el), getComputedStyle(probe)];
        const diff = props
          .map((p) => [p, mine.getPropertyValue(p), shared.getPropertyValue(p)])
          .filter(([, a, b]) => a !== b)
          .map(([p, a, b]) => `${p}: ${a} (shared: ${b})`);
        probe.remove();
        return diff;
      },
      [classes, LOOK[state]] as const,
    );
  await expect.poll(differences).toEqual([]);
}

/** Every element of `all` in the state (at least one). */
async function expectEach(all: Locator, state: State): Promise<void> {
  const count = await all.count();
  expect(count).toBeGreaterThan(0);
  for (let i = 0; i < count; i++) await expectState(all.nth(i), state);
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
    await expectState(wrong, 'chosen');
    // Chosen keeps the option's own fill (no tint that reads as right or wrong).
    const fill = (l: Locator) => l.evaluate((el) => getComputedStyle(el).backgroundColor);
    const idle = page.locator('[data-testid="quiz-option"]:not(.is-chosen)').first();
    expect(await fill(wrong)).toBe(await fill(idle));
    await hold(page);
    await wrong.click();
    await expectState(wrong, 'wrong');
    await expectState(page.locator(`[data-testid="quiz-option"][data-word="${word}"]`), 'right');
    await expectState(page.getByTestId('quiz-question'), 'wrong');
    await expect(page.locator('[data-testid="quiz-option"].is-off')).toHaveCount(2);
    await expectEach(page.locator('[data-testid="quiz-option"].is-off'), 'off');
  });

  test('Quiz: a right answer, the question card', async ({ page }) => {
    await page.goto('/1/english/unit1/quiz');
    const word = await page.getByTestId('quiz-question').getAttribute('data-word');
    const right = page.locator(`[data-testid="quiz-option"][data-word="${word}"]`);
    await right.click();
    await hold(page);
    await right.click();
    await expectState(page.getByTestId('quiz-question'), 'right');
    await expect(page.locator('[data-testid="quiz-option"].is-off')).toHaveCount(3);
    await expectEach(page.locator('[data-testid="quiz-option"].is-off'), 'off');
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
      const other = says ? 'truefalse-false' : 'truefalse-true';
      await expectState(page.getByTestId(other), 'off');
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
      // A card dragged over another: the drop target is chosen.
      await sorted.nth(1).dispatchEvent('dragover');
      await expectState(sorted.nth(1), 'chosen');
      await sorted.nth(1).dispatchEvent('dragleave');
      await expect(page.locator('.chain-card.is-chosen')).toHaveCount(0);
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
  test('Learn: the answer box, empty then typed', async ({ page }) => {
    await page.goto('/1/math/learn/addition');
    const box = page.locator('.answer-box');
    await expectState(box, 'empty');
    await page.getByTestId('numpad-1').click();
    await expectState(box, 'typed');
  });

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
    // Selected: chosen, the others empty; written (OK): typed.
    await cells.nth(0).click();
    await expectState(cells.nth(0), 'chosen');
    await expectEach(page.locator('[data-testid="pyramid-cell"].is-empty'), 'empty');
    // The first cell right (written now: typed), the others wrong.
    await typeNumber(page, (await cells.nth(0).getAttribute('data-answer')) ?? '');
    await expectState(cells.nth(0), 'typed');
    for (let i = 1; i < count; i++) {
      await cells.nth(i).click();
      await typeNumber(page, other(await cells.nth(i).getAttribute('data-answer')));
    }
    await hold(page);
    await page.getByTestId('pyramid-check').click();
    await expectState(cells.nth(0), 'right');
    await expectState(
      page.locator('[data-testid="pyramid-cell"].is-wrong.is-chosen'),
      'wrong chosen',
    );
    await expectState(
      page.locator('[data-testid="pyramid-cell"].is-wrong:not(.is-chosen)').first(),
      'wrong',
    );
  });

  test('Cauldron: the amount, empty then weighed', async ({ page }) => {
    await page.goto('/1/math/cauldron');
    await page.getByTestId('menu-play').click();
    const game = page.getByTestId('cauldron');
    await expect(game).toBeVisible();
    await skipPause(page);
    await expect(game).toHaveAttribute('data-phase', 'playing');
    const amount = page.getByTestId('cauldron-amount');
    await expectState(amount, 'empty');
    await page.getByTestId('spoon-1').click();
    await expectState(amount, 'typed');
  });

  test.describe('grade 2', () => {
    test.use({ storage: { ...MINIMAL_SETTINGS, 'hrave-uceni:grade': '2' } });
    test('Příklady: the answer, empty then typed', async ({ page }) => {
      await page.goto('/2/math/problems/play');
      const box = page.getByTestId('problems-answer');
      await expectState(box, 'empty');
      await page.getByTestId('numpad-1').click();
      await expectState(box, 'typed');
    });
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

  test('Clock: the fields, being written, typed, empty and wrong', async ({ page }) => {
    await page.goto('/2/world/clock/analog');
    const t = await clockTask(page);
    const [hours, minutes] = [
      page.getByTestId('clock-words-hours'),
      page.getByTestId('clock-words-minutes'),
    ];
    await expectState(hours, 'chosen');
    await expectState(minutes, 'empty');
    for (const d of String((twelve(t.hours) % 12) + 1))
      await page.getByTestId(`numpad-${d}`).click();
    await minutes.click();
    await expectState(hours, 'typed');
    await expectState(minutes, 'chosen');
    await page.getByTestId('numpad-0').click();
    await hold(page);
    await page.getByTestId('numpad-confirm').click();
    await expectState(hours, 'wrong');
    await skipPause(page);
    await hours.click();
    await expectState(hours, 'wrong chosen');
  });

  test('Clock: the part of the day, chosen and wrong', async ({ page }) => {
    await page.goto('/2/world/clock/digital');
    const t = await clockTask(page);
    const part = page.getByTestId(
      `clock-part-${dayPartOf(t.hours).id === 'night' ? 'morning' : 'night'}`,
    );
    await part.click();
    await expectState(part, 'chosen');
    await pressDigits(page, String(twelve(t.hours)));
    await page.getByTestId('clock-words-minutes').click();
    await pressDigits(page, '0');
    await hold(page);
    await page.getByTestId('numpad-confirm').click();
    await expectState(part, 'wrong chosen');
  });

  test.describe('school forms', () => {
    test.use({
      storage: {
        ...MINIMAL_SETTINGS,
        'hrave-uceni:grade': '2',
        ...gradeStorage('2', {
          'world:clock-direction': 'to-words',
          'world:clock-wording': 'quarters',
          'world:clock-precision': '15',
        }),
      },
    });
    test('Clock: the form, chosen and wrong', async ({ page }) => {
      await page.goto('/2/world/clock/analog');
      const t = await clockTask(page);
      expect(t.school).toBe(true);
      const right = SCHOOL_FORMS[t.minutes].id;
      const form = page.getByTestId(`clock-form-${right === 'half' ? 'whole' : 'half'}`);
      await form.click();
      await expectState(form, 'chosen');
      await pressDigits(page, String(schoolHour(t)));
      await hold(page);
      await page.getByTestId('numpad-confirm').click();
      await expectState(form, 'wrong chosen');
    });
  });
});

test.describe('Parent view', () => {
  test.use({ storage: loggedIn(), allowedErrors: ['/api/'] });

  test('"Co nejde": a selected row', async ({ page }) => {
    await page.clock.install({ time: NOON });
    await fakeParentApi(page);
    await page.goto('/1/me/parent');
    await page.getByTestId('parent-open').click();
    const row = page.locator('[data-item="en:pen:cs-en"] .row');
    await row.click();
    await expectState(row, 'chosen');
  });
});

test.describe('Nest', () => {
  test.use({ storage: LOGGED_IN });

  test('Nest: an item in use, a spell cast, the colour worn, chosen', async ({ page }) => {
    await fakeApi(page, {}, PROGRESS, PROFILE, {
      wallet: wallet({
        acorns: 10,
        // Today's two games open the spells (the browser's local day, as the page counts it).
        days: { [new Date().toLocaleDateString('sv')]: { g: 4, c: [], f: SPELL_GAMES_TODAY } },
        nest: { ...emptyNest(), owned: [...emptyNest().owned, 'bow'] },
      }),
    });
    await page.goto('/1/me/nest');
    await page.getByTestId('nest-open-things').click();
    await page.getByTestId('nest-tab-tricks').click();
    // One trick on: the other two slots are free places.
    await expectState(page.getByTestId('nest-slot-1'), 'empty');
    await page.getByTestId('nest-tab-bubbles').click();
    await expectState(page.getByTestId('nest-item-bubble-ahoj'), 'chosen');
    await page.getByTestId('nest-tab-wear').click();
    await page.getByTestId('nest-paint-bow').click();
    await expectState(page.getByTestId('nest-hue-0'), 'chosen');
    await page.getByTestId('nest-palette-done').click();
    await page.getByTestId('nest-tab-sky').click();
    await page.getByTestId('nest-cast-bubbles').click();
    await page.getByTestId('nest-yes').click();
    await expectState(page.getByTestId('nest-spell-bubbles'), 'chosen');
  });

  test('Garden: a plant being moved, chosen', async ({ page }) => {
    const garden = {
      ...emptyGarden(),
      areas: {
        flowerbed: {
          columns: 1,
          plants: [{ seed: 'daisy', col: 0, row: 0, growth: 0, produce: 0, cared: false }],
        },
      },
    };
    const w = wallet({ acorns: 10 });
    await fakeApi(page, {}, PROGRESS, PROFILE, { wallet: { ...w, parts: { ...w.parts, garden } } });
    await page.goto('/1/me/garden');
    const daisy = page.getByTestId('garden-plant-flowerbed-0-0');
    await daisy.click();
    await page.getByTestId('garden-move').click();
    await expectState(daisy, 'chosen');
    await expectState(page.getByTestId('garden-cell-flowerbed-0-1'), 'empty');
  });

  test('Garden: the bed being changed (✋), chosen', async ({ page }) => {
    const garden = { ...emptyGarden(), areas: { flowerbed: { columns: 1, plants: [] } } };
    const w = wallet({ acorns: 10 });
    await fakeApi(page, {}, PROGRESS, PROFILE, { wallet: { ...w, parts: { ...w.parts, garden } } });
    await page.goto('/1/me/garden');
    const edit = page.getByTestId('garden-edit-flowerbed');
    await edit.click();
    await expectState(edit, 'chosen');
  });

  test('Garden: where a moving tree cannot go, off', async ({ page }) => {
    const tree = (col: number) => ({
      seed: 'cherry',
      col,
      row: 0,
      growth: 0,
      produce: 0,
      cared: false,
    });
    const garden = {
      ...emptyGarden(),
      areas: {
        flowerbed: {
          columns: 5,
          plants: [tree(0), tree(2), { ...tree(4), seed: 'daisy' }],
        },
      },
    };
    const w = wallet({ acorns: 10 });
    await fakeApi(page, {}, PROGRESS, PROFILE, { wallet: { ...w, parts: { ...w.parts, garden } } });
    await page.goto('/1/me/garden');
    await page.getByTestId('garden-plant-flowerbed-0-0').click();
    await page.getByTestId('garden-move').click();
    // Column 4: a 2 × 2 there would split the other tree or leave the bed.
    await expectState(page.getByTestId('garden-plant-flowerbed-4-0'), 'off');
    await expectState(page.getByTestId('garden-cell-flowerbed-4-1'), 'off');
  });

  test('"Můj pokrok": a challenge done, right', async ({ page }) => {
    await page.clock.install({ time: NOON });
    const [play] = challengesAt(NOON.getTime());
    const progress = { ...PROGRESS, recent: finishedAt(NOON.getTime(), [{ g: play.game! }]) };
    await fakeApi(page, {}, progress, PROFILE, { now: () => NOON.getTime() });
    await page.goto('/1/me');
    const mark = page.locator(`[data-challenge="${play.id}"] .challenge-mark`);
    await expectState(mark, 'right');
  });
});
