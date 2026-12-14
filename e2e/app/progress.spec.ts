import type { Page } from '@playwright/test';
import { expect, gradeStorage, MINIMAL_SETTINGS, test } from '../fixtures';
import { answerQuiz, expectPills, expectRound, typeNumber } from '../play';

/** GameProgress: a pill per round, coloured by how the round went. */

const strip = (page: Page) => page.getByTestId('game-progress').getByRole('progressbar');

/*
 * Colours are compared with the body's text colour: a pinned theme, so the time
 * of day (auto) can never change it between the page load and the reading.
 */
const THEME = { 'hrave-uceni:theme': 'morning' };
test.use({ storage: { ...MINIMAL_SETTINGS, ...THEME } });

test('Quiz: a right answer turns its pill green, a wrong one red, the current pill moves on', async ({
  page,
}) => {
  await page.goto('/1/english/unit1/quiz');
  await expectPills(page, ['current', 'future', 'future']);
  await expect(strip(page)).toHaveAttribute('aria-valuetext', 'Otázka 1 z 3, správně 0, špatně 0');
  await answerQuiz(page, 2, { total: 3, wrong: [2] });
  await expectPills(page, ['right', 'wrong', 'current']);
  await expectRound(page, 3, 3);
  await expect(strip(page)).toHaveAttribute('aria-valuenow', '2');
  await expect(strip(page)).toHaveAttribute('aria-valuemax', '3');
  await expect(strip(page)).toHaveAttribute('aria-valuetext', 'Otázka 3 z 3, správně 1, špatně 1');
  // No numbers or icons beside the pills.
  await expect(page.getByTestId('game-progress')).toHaveText('');
});

/*
 * A strip is for games played in rounds: Learn and Pexeso have none (pills per
 * card or pair only confused); the timer stays. The Pyramid has one pill per
 * pyramid (e2e/math/games.spec.ts).
 */
test('games without rounds show no progress strip', async ({ page }) => {
  for (const url of ['/1/english/unit1/learn', '/1/english/unit1/pexeso']) {
    await page.goto(url);
    await expect(page.getByTestId('header-timer'), url).toBeVisible();
    await expect(page.getByTestId('game-progress'), url).toHaveCount(0);
  }
});

test('the current pill is outlined in the text colour in every subject', async ({ page }) => {
  const outlines: string[] = [];
  for (const url of ['/1/english/unit1/quiz', '/1/math/learn/addition', '/2/world/clock/digital']) {
    await page.goto(url);
    const pill = page.locator('[data-testid="progress-pill"][data-current]');
    await expect(pill).toHaveAttribute('data-state', 'current');
    const { shadow, text } = await pill.evaluate((el) => ({
      shadow: getComputedStyle(el).boxShadow,
      text: getComputedStyle(document.body).color,
    }));
    // The outline is the text colour (never the subject's, which reads as right or wrong).
    expect(shadow, url).toContain(text);
    outlines.push(shadow);
  }
  expect(new Set(outlines).size).toBe(1);
});

test.describe('Příklady', () => {
  test.use({
    storage: {
      ...MINIMAL_SETTINGS,
      ...THEME,
      'hrave-uceni:grade': '2',
      ...gradeStorage('2', { 'math:problems-count': '3' }),
    },
  });

  test('a wrong first try keeps the round marked as the one being played', async ({ page }) => {
    await page.goto('/2/math/problems/play');
    const problem = page.getByTestId('problems-problem');
    const answer = Number(await problem.getAttribute('data-answer'));
    await typeNumber(page, String(answer === 0 ? 1 : answer - 1));
    await expectPills(page, ['wrong', 'future', 'future']);
    const pill = page.getByTestId('progress-pill').first();
    await expect(pill).toHaveAttribute('data-current', 'true');
    const { outline, text } = await pill.evaluate((el) => ({
      outline: `${getComputedStyle(el).outlineStyle} ${getComputedStyle(el).outlineColor}`,
      text: getComputedStyle(document.body).color,
    }));
    expect(outline).toBe(`solid ${text}`);
  });
});

test.describe('20 rounds', () => {
  test.use({
    storage: {
      ...MINIMAL_SETTINGS,
      ...THEME,
      ...gradeStorage('1', { 'math:learn-count': '20' }),
    },
  });

  for (const width of [360, 390]) {
    test(
      `wrap to two rows of 10 on a ${width}px phone`,
      { tag: '@touch' },
      async ({ page, hasTouch }) => {
        // A phone has no scrollbar; the desktop project's would take 15px of the width.
        test.skip(!hasTouch, 'phones only');
        await page.setViewportSize({ width, height: 800 });
        await page.goto('/1/math/learn/addition');
        const pills = page.getByTestId('progress-pill');
        await expect(pills).toHaveCount(20);
        const boxes = await pills.evaluateAll((els) =>
          els.map((el) => {
            const r = el.getBoundingClientRect();
            return { top: Math.round(r.top + r.height / 2), width: r.width };
          }),
        );
        const rows = [...new Set(boxes.map((b) => b.top))];
        expect(rows).toHaveLength(2);
        expect(boxes.filter((b) => b.top === rows[0])).toHaveLength(10);
        // Wide enough to tell apart and to see the stripes: 25px and more on a 360px phone.
        for (const b of boxes) expect(b.width).toBeGreaterThanOrEqual(25);
      },
    );
  }
});
