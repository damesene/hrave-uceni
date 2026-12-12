import type { Page } from '@playwright/test';
import { effectLog, expect, gradeStorage, MINIMAL_SETTINGS, test } from '../fixtures';
import { expectPills, expectRound, skipPause, steppersSurviveReload, typeNumber } from '../play';

/** Math "Příklady" (docs/plans/math-problems.md): grade 2 only. */

const STORAGE = {
  ...MINIMAL_SETTINGS,
  'hrave-uceni:grade': '2',
  ...gradeStorage('2', { 'math:problems-count': '3' }),
};

test.use({ storage: STORAGE });

const SIGN: Record<string, string> = { add: '+', sub: '−' };

/** The problem on screen, from the data-* attributes the game renders. */
async function problemOf(page: Page) {
  const el = page.getByTestId('problems-problem');
  await expect(el).toBeVisible();
  const [op, a, b, answer] = await Promise.all(
    ['data-op', 'data-a', 'data-b', 'data-answer'].map(
      async (name) => (await el.getAttribute(name)) ?? '',
    ),
  );
  return { op, a: Number(a), b: Number(b), answer: Number(answer) };
}

/** Answers the round on screen right with the keypad and skips the pause after it. */
async function answerRight(page: Page): Promise<void> {
  const { answer } = await problemOf(page);
  await typeNumber(page, String(answer));
  await expect(page.getByTestId('problems-status')).toHaveText('✓ Správně!');
  await skipPause(page);
}

test(
  'Příklady: every answer right, the fanfare at the end',
  { tag: '@touch' },
  async ({ page }) => {
    await page.goto('/2/math/problems/play');
    await expect(page.getByTestId('header-timer')).toBeVisible();
    for (let i = 1; i <= 3; i++) {
      await expectRound(page, i, 3);
      await expect(page.getByTestId('problems-status')).toHaveText('Napiš výsledek');
      const { answer } = await problemOf(page);
      await typeNumber(page, String(answer));
      await expect(page.getByTestId('problems-status')).toHaveText('✓ Správně!');
      await expect(page.getByTestId('problems-answer')).toHaveAttribute('data-state', 'correct');
      await skipPause(page);
    }
    await expect(page.getByTestId('done-score')).toHaveText('3 / 3');
    expect(await effectLog(page)).toEqual(['correct', 'correct', 'correct', 'finish']);
  },
);

test('a wrong answer is marked, never told; only first tries score', async ({ page }) => {
  await page.goto('/2/math/problems/play');
  const { op, a, b, answer } = await problemOf(page);
  const w = answer === 0 ? 1 : answer - 1;
  await typeNumber(page, String(w));
  const box = page.getByTestId('problems-answer');
  await expect(box).toHaveAttribute('data-state', 'wrong');
  await expect(box).toHaveText(String(w));
  await expect(page.getByTestId('problems-status')).toHaveText('✗ Zkus to znovu');
  // The result is nowhere: the line holds the problem and the child's number only.
  await expect(page.getByTestId('problems-line')).toHaveText(`${a} ${SIGN[op]} ${b} = ${w}`);
  await expect(page.getByTestId('problems-spoken')).toHaveText(
    `${a} ${op === 'add' ? 'plus' : 'minus'} ${b} se rovná ${w}`,
  );
  await expectRound(page, 1, 3);
  // The round's pill turns wrong at once and stays so: only first tries count.
  await expectPills(page, ['wrong', 'future', 'future']);
  await expect(page.getByTestId('numpad-confirm')).toBeDisabled();
  for (let i = 0; i < String(w).length; i++) await page.getByTestId('numpad-back').click();
  await expect(box).toHaveText('?');
  await expect(box).toHaveAttribute('data-state', 'empty');
  await typeNumber(page, String(answer));
  await expect(page.getByTestId('problems-status')).toHaveText('✓ Správně!');
  await expectPills(page, ['wrong', 'future', 'future']);
  await skipPause(page);
  await expectPills(page, ['wrong', 'current', 'future']);
  await answerRight(page);
  await expectPills(page, ['wrong', 'right', 'current']);
  await answerRight(page);
  await expect(page.getByTestId('done-score')).toHaveText('2 / 3');
  expect(await effectLog(page)).toEqual(['wrong', 'correct', 'correct', 'correct', 'finish']);
});

test('play again starts afresh; Výběr goes back to the menu', async ({ page }) => {
  // A seeded random source: the two games' problems are known to differ.
  await page.addInitScript(() => {
    let seed = 7;
    Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  });
  await page.goto('/2/math/problems/play');
  const seen = async () => {
    const { op, a, b } = await problemOf(page);
    return `${a} ${op} ${b}`;
  };
  const first: string[] = [await seen()];
  const { answer } = await problemOf(page);
  const w = String(answer === 0 ? 1 : answer - 1);
  await typeNumber(page, w);
  await expect(page.getByTestId('problems-status')).toHaveText('✗ Zkus to znovu');
  for (let i = 0; i < w.length; i++) await page.getByTestId('numpad-back').click();
  await typeNumber(page, String(answer));
  await skipPause(page);
  for (let i = 0; i < 2; i++) {
    first.push(await seen());
    await answerRight(page);
  }
  await expect(page.getByTestId('done-score')).toHaveText('2 / 3');
  // Time stands still from here and moves only when the test moves it.
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await page.getByTestId('done-restart').click();
  // The timer starts again from zero and runs.
  await expect(page.getByTestId('header-timer')).toContainText('00:00');
  await page.clock.runFor(2000);
  await expect(page.getByTestId('header-timer')).toContainText('00:02');
  await expectRound(page, 1, 3);
  await expect(page.getByTestId('problems-answer')).toHaveAttribute('data-state', 'empty');
  const second: string[] = [];
  for (let i = 0; i < 3; i++) {
    second.push(await seen());
    await answerRight(page);
  }
  // New problems, and the score starts again from zero: three first tries.
  expect(second).not.toEqual(first);
  await expect(page.getByTestId('done-score')).toHaveText('3 / 3');
  await page.getByTestId('done-home').click();
  await expect(page).toHaveURL('/2/math/problems');
});

test('a digit that changes nothing keeps the mark; the next one appends', async ({ page }) => {
  await page.goto('/2/math/problems/play');
  const { answer } = await problemOf(page);
  const w = answer === 5 ? 4 : 5;
  await typeNumber(page, String(w));
  const box = page.getByTestId('problems-answer');
  const status = page.getByTestId('problems-status');
  const confirm = page.getByTestId('numpad-confirm');
  await expect(box).toHaveAttribute('data-state', 'wrong');
  // The same digit replaces the red number with itself: nothing changes.
  await page.getByTestId(`numpad-${w}`).click();
  await expect(box).toHaveText(String(w));
  await expect(box).toHaveAttribute('data-state', 'wrong');
  await expect(status).toHaveText('✗ Zkus to znovu');
  await expect(confirm).toBeDisabled();
  // That press ended the replacing: the next digit appends.
  await page.getByTestId('numpad-6').click();
  await expect(box).toHaveText(`${w}6`);
  await expect(box).toHaveAttribute('data-state', 'typed');
  await expect(status).toHaveText('Napiš výsledek');
  await expect(confirm).toBeEnabled();
});

test('keyboard: digits, Backspace and Enter; Enter on a focused keypad button presses it', async ({
  page,
}) => {
  await page.goto('/2/math/problems/play');
  const { answer } = await problemOf(page);
  const box = page.getByTestId('problems-answer');
  await page.keyboard.press('9');
  await expect(box).toHaveText('9');
  await page.keyboard.press('Backspace');
  await expect(box).toHaveText('?');
  for (const digit of String(answer)) await page.keyboard.press(digit);
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('problems-status')).toHaveText('✓ Správně!');
  await skipPause(page);
  await expectRound(page, 2, 3);
  await page.keyboard.press('1');
  const five = page.getByTestId('numpad-5');
  await expect(five).toBeVisible();
  await five.focus();
  await expect(five).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(box).toHaveText('15');
  await expectRound(page, 2, 3);
  expect(await effectLog(page)).toEqual(['correct']);
});

/** Types a value into a settings stepper the way a child would (it applies on blur). */
async function fillStepper(page: Page, id: string, value: string): Promise<void> {
  const input = page.getByTestId(`setting-math-problems-${id}-value`);
  await input.fill(value);
  await input.blur();
}

const stepper = (page: Page, id: string) => page.getByTestId(`setting-math-problems-${id}-value`);

test('the menu settings are kept and used by the game', async ({ page }) => {
  await page.goto('/2/math/problems');
  await page.getByTestId('settings-toggle').click();
  await page.getByTestId('setting-math-problems-ops-sub').click();
  await fillStepper(page, 'min', '20');
  await fillStepper(page, 'max', '40');
  await fillStepper(page, 'result-max', '10');
  await page.reload();
  await page.getByTestId('settings-toggle').click();
  await expect(stepper(page, 'min')).toHaveValue('20');
  await expect(stepper(page, 'max')).toHaveValue('40');
  await expect(stepper(page, 'result-max')).toHaveValue('10');
  await expect(page.getByTestId('setting-math-problems-ops-sub')).toHaveClass(/active/);
  await page.getByTestId('menu-play').click();
  await expect(page).toHaveURL('/2/math/problems/play');
  for (let i = 1; i <= 3; i++) {
    await expectRound(page, i, 3);
    const { op, a, b, answer } = await problemOf(page);
    expect(op).toBe('sub');
    for (const n of [a, b]) {
      expect(n).toBeGreaterThanOrEqual(20);
      expect(n).toBeLessThanOrEqual(40);
    }
    expect(answer).toBeLessThanOrEqual(10);
    await answerRight(page);
  }
  await expect(page.getByTestId('done-score')).toHaveText('3 / 3');
});

test('adding with a large minimum: the result max follows, then the minimum', async ({ page }) => {
  await page.goto('/2/math/problems');
  await page.getByTestId('settings-toggle').click();
  const min = stepper(page, 'min');
  const resultMax = stepper(page, 'result-max');
  await expect(min).toHaveAttribute('max', '50');
  await page.getByTestId('setting-math-problems-ops-add').click();
  await expect(min).toHaveAttribute('max', '50');
  await page.getByTestId('setting-math-problems-ops-sub').click();
  await expect(min).toHaveAttribute('max', '100');
  await page.getByTestId('setting-math-problems-ops-add').click();
  await expect(min).toHaveAttribute('max', '50');
  await fillStepper(page, 'result-max', '60');
  await fillStepper(page, 'min', '40');
  await expect(resultMax).toHaveValue('80');
  await fillStepper(page, 'min', '50');
  await expect(resultMax).toHaveValue('100');
  // The stepper stops at the cap: the input never shows a number that is not stored.
  await fillStepper(page, 'min', '70');
  await expect(min).toHaveValue('50');
  await expect(resultMax).toHaveValue('100');
  await fillStepper(page, 'result-max', '40');
  await expect(min).toHaveValue('20');
});

test('minimum above maximum lifts the maximum, and the other way round', async ({ page }) => {
  await page.goto('/2/math/problems');
  await page.getByTestId('settings-toggle').click();
  await page.getByTestId('setting-math-problems-ops-sub').click();
  const min = stepper(page, 'min');
  const max = stepper(page, 'max');
  await fillStepper(page, 'max', '30');
  await fillStepper(page, 'min', '50');
  await expect(max).toHaveValue('50');
  await fillStepper(page, 'max', '20');
  await expect(min).toHaveValue('20');
  await page.reload();
  await page.getByTestId('settings-toggle').click();
  await expect(min).toHaveValue('20');
  await expect(max).toHaveValue('20');
});

test('steppers and the operation survive a reload', async ({ page }) => {
  await steppersSurviveReload(page, '/2/math/problems', [
    'setting-math-problems-min',
    'setting-math-problems-max',
    'setting-math-problems-result-max',
    'setting-math-problems-count',
  ]);
  await page.getByTestId('setting-math-problems-ops-sub').click();
  await expect(page.getByTestId('setting-math-problems-ops-sub')).toHaveClass(/active/);
  await page.reload();
  await page.getByTestId('settings-toggle').click();
  await expect(page.getByTestId('setting-math-problems-ops-sub')).toHaveClass(/active/);
  await expect(page.getByTestId('setting-math-problems-ops-both')).not.toHaveClass(/active/);
});

test.describe('a 360px phone', { tag: '@touch' }, () => {
  test.use({
    viewport: { width: 360, height: 740 },
    hasTouch: true,
    storage: {
      ...STORAGE,
      ...gradeStorage('2', { 'math:problems-min': '0', 'math:problems-ops': 'sub' }),
    },
  });

  test.beforeEach(async ({ page }) => {
    // Subtraction has no operation draw: the answer draw takes the smallest answer (0),
    // the pair draw the last pair with it, 100 − 100.
    await page.addInitScript(() => {
      let i = 0;
      Math.random = () => (i++ % 2 === 0 ? 0 : 0.999);
    });
  });

  test('the widest problem fits, and nothing moves while typing', async ({ page }) => {
    await page.goto('/2/math/problems/play');
    const problem = page.getByTestId('problems-problem');
    await expect(problem).toHaveAttribute('data-a', '100');
    await expect(problem).toHaveAttribute('data-b', '100');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      360,
    );
    for (const id of ['problems-line', 'numpad-confirm']) {
      const box = (await page.getByTestId(id).boundingBox())!;
      expect(box.x, id).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width, id).toBeLessThanOrEqual(360 - 20);
      expect(box.y + box.height, id).toBeLessThanOrEqual(740);
    }
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    // The numbers themselves stay inside the line (the line is as wide as its card).
    const line = (await page.getByTestId('problems-line').boundingBox())!;
    const first = (await page.getByTestId('problems-a').boundingBox())!;
    const last = (await page.getByTestId('problems-answer').boundingBox())!;
    expect(first.x).toBeGreaterThanOrEqual(line.x);
    expect(last.x + last.width).toBeLessThanOrEqual(line.x + line.width);
    expect(
      await page.getByTestId('problems-line').evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBe(true);

    const answer = page.getByTestId('problems-answer');
    const boxes = async () => {
      const [ans, a] = [
        (await answer.boundingBox())!,
        (await page.getByTestId('problems-a').boundingBox())!,
      ];
      return { answerX: ans.x, answerWidth: ans.width, aX: a.x };
    };
    const empty = await boxes();
    await page.getByTestId('numpad-1').click();
    await expect(answer).toHaveText('1');
    expect(await boxes()).toEqual(empty);
    await page.getByTestId('numpad-0').click();
    await page.getByTestId('numpad-0').click();
    await expect(answer).toHaveText('100');
    expect(await boxes()).toEqual(empty);

    const keypad = async () => (await page.getByTestId('numpad-confirm').boundingBox())!;
    const before = await keypad();
    await page.getByTestId('numpad-confirm').click();
    await expect(page.getByTestId('problems-status')).toHaveText('✗ Zkus to znovu');
    expect(await keypad()).toEqual(before);
    await page.getByTestId('numpad-0').click();
    await expect(answer).toHaveText('0');
    await page.getByTestId('numpad-confirm').click();
    await expect(page.getByTestId('problems-status')).toHaveText('✓ Správně!');
    expect(await keypad()).toEqual(before);
  });
});
