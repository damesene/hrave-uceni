import type { Page } from '@playwright/test';
import { effectLog, expect, gradeStorage, MINIMAL_SETTINGS, synthLog, test } from '../fixtures';
import {
  expectPills,
  expectRound,
  CAULDRON_BREW_PAUSE,
  setRange,
  skipPause,
  solvePyramid,
  typeNumber,
  weigh,
  wrongNumber,
} from '../play';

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
      // Row signs only where rows differ (mixed); given numbers are shown, not typed.
      await expect(page.getByTestId('pyramid-sign')).toHaveCount(kind === 'mixed' ? 3 : 0);
      await expect(page.getByTestId('pyramid-given').first()).toBeVisible();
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

// Every math game shows the header timer, which stops on the done screen.
test('Pyramid: the timer runs while solving and stops when solved', async ({ page }) => {
  await page.goto('/1/math/pyramids/addition');
  const timer = page.getByTestId('header-timer');
  await expect(timer).toBeVisible();
  const cells = page.getByTestId('pyramid-cell');
  const count = await cells.count();
  for (let i = 0; i < count; i++) {
    await cells.nth(i).click();
    await typeNumber(page, (await cells.nth(i).getAttribute('data-answer')) ?? '');
  }
  await page.getByTestId('pyramid-check').click();
  await expect(page.getByTestId('done-screen')).toBeVisible();
  const stopped = await timer.textContent();
  await page.clock.runFor(3000);
  await expect(timer).toHaveText(stopped ?? '');
  // A new pyramid starts the time again (time stands still from here).
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await page.getByTestId('done-restart').click();
  await expect(timer).toContainText('00:00');
});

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

/*
 * Pyramids in rounds: a pill per pyramid (wrong when a check found a wrong
 * cell, right when solved without one), every wrong cell a mistake, the medal
 * from the accuracy over every cell to fill (6 a pyramid at difficulty 0).
 */
test.describe('Pyramid rounds', () => {
  test.use({
    storage: { ...MINIMAL_SETTINGS, ...gradeStorage('1', { 'math:pyramid-count': '2' }) },
  });

  test(
    'two pyramids, two mistakes in the first: pills, summary, silver',
    { tag: '@touch' },
    async ({ page }) => {
      await page.goto('/1/math/pyramids/addition');
      await expectPills(page, ['current', 'future']);
      await expect(page.getByRole('progressbar')).toHaveAttribute(
        'aria-valuetext',
        'Pyramida 1 z 2, správně 0, špatně 0',
      );

      await solvePyramid(page, [0, 3]);
      // Solved after a fix: "Správně", the pill stays wrong, then the next pyramid.
      await expect(page.getByTestId('pyramid-feedback')).toHaveText('✓ Správně!');
      await expectPills(page, ['wrong', 'future']);
      await expect(page.getByTestId('numpad-1')).toBeDisabled();
      await skipPause(page);
      await expectPills(page, ['wrong', 'current']);
      await expect(page.getByTestId('pyramid-check')).toBeVisible();
      await expect(page.locator('[data-testid="pyramid-cell"].is-empty')).toHaveCount(5);

      await solvePyramid(page);
      await expect(page.getByTestId('done-screen')).toBeVisible();
      await expectPills(page, ['wrong', 'right']);
      // 12 cells, 2 mistakes: 10 / 12 = 83 %.
      await expect(page.getByTestId('done-medal')).toHaveAttribute('data-reaction', 'silver');
      await expect(page.getByTestId('done-stars')).toHaveAttribute('data-stars', '2');
      await expect(page.getByTestId('done-score')).toHaveText('83 %');
      await expect(page.getByTestId('done-label')).toHaveText('2 opravy z 12 políček');
      await expect(page.getByTestId('done-screen')).toBeInViewport();

      // Again: new pyramids, nothing counted.
      await page.getByTestId('done-restart').click();
      await expectPills(page, ['current', 'future']);
    },
  );

  test('by keyboard: digits and Enter, the check by Enter; no mistake is gold', async ({
    page,
  }) => {
    await page.goto('/1/math/pyramids/addition');
    const selected = page.locator('[data-testid="pyramid-cell"].is-chosen');
    for (let round = 0; round < 2; round++) {
      await expect(page.getByTestId('pyramid-check')).toBeVisible();
      // The selected cell moves on by itself after each Enter, the base first.
      while ((await selected.count()) > 0) {
        const answer = (await selected.getAttribute('data-answer')) ?? '';
        await page.keyboard.type(answer);
        await page.keyboard.press('Enter');
      }
      await page.getByTestId('pyramid-check').focus();
      await page.keyboard.press('Enter');
      if (round === 0) {
        await expect(page.getByTestId('pyramid-feedback')).toBeVisible();
        await skipPause(page);
      }
    }
    await expect(page.getByTestId('done-screen')).toBeVisible();
    await expectPills(page, ['right', 'right']);
    await expect(page.getByTestId('done-medal')).toHaveAttribute('data-reaction', 'gold');
    await expect(page.getByTestId('done-score')).toHaveText('Bez chyby!');
    await expect(page.getByTestId('done-label')).toHaveText('Všech 12 políček napoprvé');
  });

  test('a wrong cell typed by keyboard and fixed: one mistake', async ({ page }) => {
    await page.goto('/1/math/pyramids/addition');
    const selected = page.locator('[data-testid="pyramid-cell"].is-chosen');
    await expect(selected).toHaveCount(1);
    let first = true;
    while ((await selected.count()) > 0) {
      const answer = (await selected.getAttribute('data-answer')) ?? '';
      await page.keyboard.type(first ? wrongNumber(answer) : answer);
      await page.keyboard.press('Enter');
      first = false;
    }
    await page.getByTestId('pyramid-check').focus();
    await page.keyboard.press('Enter');
    await expectPills(page, ['wrong', 'future']);
    // The wrong cell is selected: its right number replaces the old one.
    const answer = (await selected.getAttribute('data-answer')) ?? '';
    await page.keyboard.type(answer);
    await page.keyboard.press('Enter');
    await page.getByTestId('pyramid-check').focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('pyramid-feedback')).toBeVisible();
    await skipPause(page);
    await solvePyramid(page);
    await expect(page.getByTestId('done-label')).toHaveText('1 oprava z 12 políček');
    await expect(page.getByTestId('done-score')).toHaveText('91 %');
  });
});

test.describe('Math Learn', () => {
  // Fixed in 1.6 (synchronous init): the first render used to draw 0 + 0 and log SVG errors.
  test('draws its first problem without SVG errors', async ({ page }) => {
    await page.goto('/1/math/learn/addition');
    await expect(page.getByTestId('numpad-confirm')).toBeVisible();
  });

  // ✓ with nothing typed looks off (the disabled colours win over the key's own), and on once typed.
  test('the confirm key looks disabled until there is an answer', async ({ page }) => {
    await page.goto('/1/math/learn/addition');
    const confirm = page.getByTestId('numpad-confirm');
    const background = () => confirm.evaluate((el) => getComputedStyle(el).backgroundColor);
    await expect(confirm).toBeDisabled();
    const off = await background();
    await page.getByTestId('numpad-1').click();
    await expect(confirm).toBeEnabled();
    expect(await background()).not.toBe(off);
  });

  for (const kind of ['addition', 'subtraction']) {
    test(
      `${kind}: every answer right`,
      { tag: kind === 'addition' ? '@touch' : [] },
      async ({ page }) => {
        await page.goto(`/1/math/learn/${kind}`);
        for (let i = 0; i < 3; i++) {
          await expect(page.getByTestId('numpad-confirm')).toBeVisible();
          await expectRound(page, i + 1, 3);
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

test('Cauldron: a wrong brew, then the right one: the first try counts', async ({ page }) => {
  await page.goto('/1/math/cauldron');
  await page.getByTestId('menu-play').click();
  const game = page.getByTestId('cauldron');
  await expect(game).toBeVisible();
  await skipPause(page);
  await expect(game).toHaveAttribute('data-phase', 'playing');
  const answer = Number(await game.getAttribute('data-answer'));
  await weigh(page, answer + 1);
  await page.getByTestId('cauldron-brew').click();
  await skipPause(page, CAULDRON_BREW_PAUSE);
  await expect.poll(() => effectLog(page)).toEqual(['wrong']);
  await expectPills(page, ['wrong']);
  await expectRound(page, 1, 1);
  await skipPause(page);
  await expect(game).toHaveAttribute('data-phase', 'playing');
  await weigh(page, answer);
  await page.getByTestId('cauldron-brew').click();
  await skipPause(page);
  await expect(page.getByTestId('done-score')).toHaveText('0 / 1');
  // Play again: the score starts afresh, a first-try brew counts.
  await page.getByTestId('done-restart').click();
  await expect(game).toBeVisible();
  await skipPause(page);
  await expect(game).toHaveAttribute('data-phase', 'playing');
  await weigh(page, Number(await game.getAttribute('data-answer')));
  await page.getByTestId('cauldron-brew').click();
  await skipPause(page);
  await expect(page.getByTestId('done-score')).toHaveText('1 / 1');
});

test('Train: a wrong stop, then right: the first try counts', async ({ page }) => {
  await page.goto('/1/math/train');
  await page.getByTestId('menu-play').click();
  const game = page.getByTestId('train');
  await expect(game).toHaveAttribute('data-phase', 'playing');
  const answer = Number(await game.getAttribute('data-answer'));
  await setRange(page, 'train-slider', String(answer === 0 ? 1 : answer - 1));
  await page.getByTestId('train-submit').click();
  await expect(game).toHaveAttribute('data-phase', 'wrong');
  await expectPills(page, ['wrong', 'future', 'future']);
  await expectRound(page, 1, 3);
  await skipPause(page);
  await setRange(page, 'train-slider', String(answer));
  await page.getByTestId('train-submit').click();
  await expect(game).toHaveAttribute('data-phase', 'correct');
  await page.getByTestId('train-submit').click();
  await expectPills(page, ['wrong', 'current', 'future']);
  for (let i = 1; i < 3; i++) {
    await expect(game).toHaveAttribute('data-phase', 'playing');
    await setRange(page, 'train-slider', (await game.getAttribute('data-answer')) ?? '');
    await page.getByTestId('train-submit').click();
    await expect(game).toHaveAttribute('data-phase', 'correct');
    await page.getByTestId('train-submit').click();
  }
  await expect(page.getByTestId('done-score')).toHaveText('2 / 3');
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

test.describe('Cauldron: the story read aloud on tap', () => {
  const STORY =
    'Zákazníci přicházejí do tvé věže a chtějí uvařit kouzelné lektvary. Spočítej, kolik chybějící přísady musíš přidat do kotlíku!';
  const endSpeech = (page: Page) =>
    page.evaluate(() => (window as unknown as { __endSpeech: () => void }).__endSpeech());
  const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const playing = async (page: Page) => {
    await expect(page.getByTestId('cauldron')).toBeVisible();
    await skipPause(page);
    await expect(page.getByTestId('cauldron')).toHaveAttribute('data-phase', 'playing');
  };
  const cancels = (page: Page) =>
    page.evaluate(() => (window as unknown as { __cancels: number }).__cancels);

  // Web Speech that keeps talking until the test ends the phrase, and counts cancels.
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as {
        __synthLog: string[];
        __endSpeech: () => void;
        __cancels: number;
      };
      const pending: { onend: (() => void) | null }[] = [];
      const synth = window.speechSynthesis as unknown as {
        speak: (u: { text: string; onend: (() => void) | null }) => void;
        cancel: () => void;
      };
      w.__cancels = 0;
      synth.speak = (u) => {
        w.__synthLog.push(u.text);
        pending.push(u);
      };
      synth.cancel = () => {
        w.__cancels++;
      };
      w.__endSpeech = () => pending.shift()?.onend?.();
    });
  });

  test('the intro story: Czech text, highlighted while read, not twice at once', async ({
    page,
  }) => {
    await page.goto('/1/math/cauldron');
    const story = page.getByTestId('story-read');
    // Named by what it shows (voice control), plus a hint for screen readers.
    await expect(story).toHaveAccessibleName(
      new RegExp(`^${escape(STORY)}\\s*\\(přečíst nahlas\\)$`),
    );
    await expect(story).toContainText(`${STORY} 🔊`);
    // Nothing is read until tapped.
    expect(await synthLog(page)).toEqual([]);
    await expect(story).not.toHaveClass(/speaking/);
    await story.click();
    await expect(story).toHaveClass(/speaking/);
    await story.click();
    expect(await synthLog(page)).toEqual([STORY]);
    await endSpeech(page);
    await expect(story).not.toHaveClass(/speaking/);
    // By keyboard too.
    await story.focus();
    await page.keyboard.press('Enter');
    await expect(story).toHaveClass(/speaking/);
    expect(await synthLog(page)).toEqual([STORY, STORY]);
    // Starting the game is never blocked by the reading, and it stops it.
    const before = await cancels(page);
    await page.getByTestId('menu-play').click();
    await expect(page.getByTestId('cauldron')).toBeVisible();
    expect(await cancels(page)).toBeGreaterThan(before);
  });

  test(
    'the customer: their line read, the brew not blocked, leaving stops it',
    { tag: '@touch' },
    async ({ page }) => {
      const start = async () => {
        await page.goto('/1/math/cauldron');
        await page.getByTestId('menu-play').click();
        await expect(page.getByTestId('cauldron')).toBeVisible();
        await skipPause(page);
        await expect(page.getByTestId('cauldron')).toHaveAttribute('data-phase', 'playing');
      };
      await start();
      const game = page.getByTestId('cauldron');
      const bubble = page.getByTestId('cauldron-customer-read');
      const line = (await page.getByTestId('cauldron-line').textContent())!.trim();
      expect(line).toMatch(/\p{L}/u);
      await expect(bubble).toHaveAccessibleName(
        new RegExp(`${escape(line)}\\s*\\(přečíst nahlas\\)$`),
      );
      expect(await synthLog(page)).toEqual([]);
      await bubble.click();
      await expect(bubble).toHaveClass(/speaking/);
      await bubble.click();
      expect(await synthLog(page)).toEqual([line]);
      // Brewing while it speaks works as always.
      await weigh(page, Number(await game.getAttribute('data-answer')));
      await page.getByTestId('cauldron-brew').click();
      await skipPause(page, CAULDRON_BREW_PAUSE);
      await expect.poll(() => effectLog(page)).toEqual(['correct']);
      await skipPause(page);
      await expect(page.getByTestId('done-score')).toHaveText('1 / 1');

      // Leaving while it speaks stops the voice.
      await start();
      await bubble.click();
      await expect(bubble).toHaveClass(/speaking/);
      const before = await cancels(page);
      await page.getByTestId('header-back').click();
      await expect(game).toHaveCount(0);
      expect(await cancels(page)).toBeGreaterThan(before);
    },
  );

  test.describe('with two rounds', () => {
    test.use({
      storage: { ...MINIMAL_SETTINGS, ...gradeStorage('1', { 'math:cauldron-count': '2' }) },
    });

    test('the next customer stops the reading of the last one', async ({ page }) => {
      // One customer with one line and every recipe named alike: both rounds show the
      // same line, so only the new turn (not a new text) can stop the old reading.
      await page.route('**/content/shared/cauldron.json', async (route) => {
        const json = await (await route.fetch()).json();
        json.recipes = json.recipes.map((r: { ings: string[] }) => ({ ...r, name: 'Lektvar' }));
        json.customers = [{ ...json.customers[0], templates: ['Uvař mi {potion}!'] }];
        await route.fulfill({ json });
      });
      await page.goto('/1/math/cauldron');
      await page.getByTestId('menu-play').click();
      await playing(page);
      const game = page.getByTestId('cauldron');
      const bubble = page.getByTestId('cauldron-customer-read');
      const first = (await page.getByTestId('cauldron-line').textContent())!.trim();
      expect(first).toBe('Uvař mi Lektvar!');
      await bubble.click();
      await expect(bubble).toHaveClass(/speaking/);
      const before = await cancels(page);
      await weigh(page, Number(await game.getAttribute('data-answer')));
      await page.getByTestId('cauldron-brew').click();
      await playing(page);
      await expectRound(page, 2, 2);
      await expect(page.getByTestId('cauldron-line')).toHaveText(first);
      await expect(bubble).not.toHaveClass(/speaking/);
      expect(await cancels(page)).toBeGreaterThan(before);
      // Its own line is read on tap as usual.
      await bubble.click();
      await expect(bubble).toHaveClass(/speaking/);
    });
  });

  test('Enter on the focused customer reads, it does not brew', async ({ page }) => {
    await page.goto('/1/math/cauldron');
    await page.getByTestId('menu-play').click();
    await playing(page);
    const game = page.getByTestId('cauldron');
    await weigh(page, Number(await game.getAttribute('data-answer')));
    const bubble = page.getByTestId('cauldron-customer-read');
    await bubble.focus();
    await page.keyboard.press('Enter');
    await expect(bubble).toHaveClass(/speaking/);
    await skipPause(page);
    await expect(game).toHaveAttribute('data-phase', 'playing');
    expect(await effectLog(page)).toEqual([]);
    expect(await synthLog(page)).toHaveLength(1);
  });

  test('without Web Speech nothing breaks and no highlight stays', async ({ page }) => {
    await page.addInitScript(() =>
      Object.defineProperty(window, 'speechSynthesis', { value: undefined, configurable: true }),
    );
    await page.goto('/1/math/cauldron');
    const story = page.getByTestId('story-read');
    await story.click();
    await expect(story).not.toHaveClass(/speaking/);
    await page.getByTestId('menu-play').click();
    await expect(page.getByTestId('cauldron')).toBeVisible();
  });
});

test('Train: every stop right', { tag: '@touch' }, async ({ page }) => {
  await page.goto('/1/math/train');
  await page.getByTestId('menu-play').click();
  const game = page.getByTestId('train');
  for (let i = 0; i < 3; i++) {
    await expect(game).toHaveAttribute('data-phase', 'playing');
    await expectRound(page, i + 1, 3);
    await setRange(page, 'train-slider', (await game.getAttribute('data-answer')) ?? '');
    await page.getByTestId('train-submit').click();
    await expect(game).toHaveAttribute('data-phase', 'correct');
    await page.getByTestId('train-submit').click();
  }
  await expect(page.getByTestId('done-score')).toHaveText('3 / 3');
  await expect.poll(() => effectLog(page)).toEqual(['correct', 'correct', 'correct', 'finish']);
});

// The full train is where the slider starts, never the answer: the button waits for a move.
test('Train: the answer button waits until the slider is moved', async ({ page }) => {
  await page.goto('/1/math/train');
  await page.getByTestId('menu-play').click();
  const game = page.getByTestId('train');
  const submit = page.getByTestId('train-submit');
  const waiting = async () => {
    await expect(game).toHaveAttribute('data-phase', 'playing');
    await expect(submit).toBeDisabled();
    await expect(submit).toHaveText('👆 Posuň a odpověz');
  };
  await waiting();
  // Enter on the untouched slider answers nothing: no sound, no lost first try.
  await page.keyboard.press('Enter');
  await skipPause(page);
  await expect(game).toHaveAttribute('data-phase', 'playing');
  expect(await effectLog(page)).toEqual([]);
  // An arrow key is a move too.
  await page.keyboard.press('ArrowLeft');
  await expect(submit).toBeEnabled();
  await expect(submit).toContainText('✓ Zbývá');
  for (let i = 0; i < 3; i++) {
    if (i > 0) await waiting(); // every new stop waits for a move again
    await setRange(page, 'train-slider', (await game.getAttribute('data-answer')) ?? '');
    await submit.click();
    await expect(game).toHaveAttribute('data-phase', 'correct');
    await submit.click();
  }
  // Every stop right on the first try: the early Enter did not count.
  await expect(page.getByTestId('done-score')).toHaveText('3 / 3');
  await expect.poll(() => effectLog(page)).toEqual(['correct', 'correct', 'correct', 'finish']);
  // Playing again waits for a move as well.
  await page.getByTestId('done-restart').click();
  await waiting();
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

// A small phone: everything a round needs is on the screen, nothing to scroll to.
test.describe('360 × 740', () => {
  test.use({ viewport: { width: 360, height: 740 } });

  const onScreen = async (page: Page, testId: string) => {
    const box = (await page.getByTestId(testId).boundingBox())!;
    expect(box.y, testId).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height, testId).toBeLessThanOrEqual(740);
  };

  test(
    'Pyramids: the progress, keypad and check fit the screen',
    { tag: '@touch' },
    async ({ page }) => {
      await page.goto('/1/math/pyramids/mixed');
      await expect(page.getByTestId('pyramid-cell').first()).toBeVisible();
      for (const id of ['game-progress', 'numpad-0', 'numpad-confirm', 'pyramid-check'])
        await onScreen(page, id);
      // The top cell is under the header, not behind it.
      const top = (await page.getByTestId('pyramid-cell').first().boundingBox())!;
      expect(top.y).toBeGreaterThan(56);
    },
  );

  test.describe('the longest train', () => {
    // 20 wagons (train-min and train-max): the most rows of wagons.
    test.use({
      storage: {
        ...MINIMAL_SETTINGS,
        ...gradeStorage('1', { 'math:train-min': '20', 'math:train-max': '20' }),
      },
    });

    test(
      'Train: the slider and the answer button fit the screen',
      { tag: '@touch' },
      async ({ page }) => {
        await page.goto('/1/math/train');
        await page.getByTestId('menu-play').click();
        const game = page.getByTestId('train');
        await expect(game).toHaveAttribute('data-phase', 'playing');
        await expect(page.locator('.train .wagon-wrap')).toHaveCount(20);
        for (const id of ['train-slider', 'train-submit']) await onScreen(page, id);
      },
    );
  });

  test.describe('the tallest recipe', () => {
    // Four ingredients (setting cauldron-ings): the longest recipe card.
    test.use({
      storage: { ...MINIMAL_SETTINGS, ...gradeStorage('1', { 'math:cauldron-ings': '4' }) },
    });

    test(
      'Cauldron: the spoons and the brew button fit the screen',
      { tag: '@touch' },
      async ({ page }) => {
        await page.goto('/1/math/cauldron');
        await page.getByTestId('menu-play').click();
        const game = page.getByTestId('cauldron');
        await expect(game).toBeVisible();
        await skipPause(page);
        await expect(game).toHaveAttribute('data-phase', 'playing');
        await expect(page.locator('.ing-row')).toHaveCount(4);
        for (const id of ['cauldron-measured', 'spoon-1', 'spoon-clear', 'cauldron-brew'])
          await onScreen(page, id);
      },
    );
  });
});

// A laptop: the Pyramid's progress (ten pyramids, one row), board, keypad and check without scrolling.
test.describe('1280 × 800', () => {
  test.use({
    viewport: { width: 1280, height: 800 },
    storage: { ...MINIMAL_SETTINGS, ...gradeStorage('1', { 'math:pyramid-count': '10' }) },
  });

  test('Pyramids: the progress, keypad and check fit the screen', async ({ page }) => {
    await page.goto('/1/math/pyramids/mixed');
    await expect(page.getByTestId('progress-pill')).toHaveCount(10);
    for (const id of ['game-progress', 'numpad-0', 'numpad-confirm', 'pyramid-check']) {
      const box = (await page.getByTestId(id).boundingBox())!;
      expect(box.y, id).toBeGreaterThanOrEqual(56);
      expect(box.y + box.height, id).toBeLessThanOrEqual(800);
    }
  });
});
