import { effectLog, expect, test } from '../fixtures';
import { expectRound, skipPause, typeNumber, expectPill, expectPills } from '../play';

/** Feedback is a sound effect (src/lib/audio/effects.ts), never a spoken phrase. */

/** A different answer than `answer`, with no more digits. */
const wrongAnswer = (answer: string) => String(answer === '0' ? 1 : Number(answer) - 1);

test('Math Learn: right, wrong, right, then the fanfare on the done screen', async ({ page }) => {
  await page.goto('/1/math/learn/addition');
  const expected = ['correct', 'wrong', 'correct'];
  for (let i = 0; i < 3; i++) {
    await expect(page.getByTestId('numpad-confirm')).toBeVisible();
    await expectRound(page, i + 1, 3);
    const answer = (await page.getByTestId('mathlearn-problem').getAttribute('data-answer')) ?? '';
    await typeNumber(page, expected[i] === 'wrong' ? wrongAnswer(answer) : answer);
    await expect.poll(() => effectLog(page)).toEqual(expected.slice(0, i + 1));
    await expectPill(page, i + 1, expected[i] === 'wrong' ? 'wrong' : 'right');
    await skipPause(page);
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
  // Its pill is wrong, the others done; selected, it keeps its red frame inside a ring.
  await expectPills(page, ['wrong', ...Array<'done'>(count - 1).fill('done')]);
  await expect(cells.first()).toHaveClass(/selected/);
  const frame = await cells.first().evaluate((el) => {
    for (const a of el.getAnimations()) a.finish();
    const probe = document.createElement('div');
    probe.style.border = '2px solid var(--danger-frame)';
    el.parentElement!.append(probe);
    const danger = getComputedStyle(probe).borderTopColor;
    probe.remove();
    const s = getComputedStyle(el);
    return { border: s.borderTopColor, danger, outline: s.outlineStyle };
  });
  expect(frame.border).toBe(frame.danger);
  expect(frame.outline).toBe('solid');

  // The wrong cell is selected again: its first digit replaces the old input.
  await typeNumber(page, first);
  await page.getByTestId('pyramid-check').click();
  await expect(page.getByTestId('done-screen')).toBeVisible();
  await expect.poll(() => effectLog(page)).toEqual(['wrong', 'finish']);
});
