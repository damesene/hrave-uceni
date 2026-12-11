import { expect, type Page } from '@playwright/test';

/**
 * Play-through helpers. Every answer is read from data-* attributes the game
 * renders, never derived from a random seed.
 */

/**
 * Answers the first `answers` of `total` questions. Questions whose 1-based
 * number is in `wrong` get a wrong option.
 */
export async function answerQuiz(
  page: Page,
  answers: number,
  { total = answers, wrong = [] as number[] } = {},
): Promise<void> {
  for (let i = 1; i <= answers; i++) {
    await expect(page.getByTestId('score-progress')).toContainText(`${i}/${total}`);
    const word = await page.getByTestId('quiz-question').getAttribute('data-word');
    const options = page.getByTestId('quiz-option');
    const option = wrong.includes(i)
      ? options.and(page.locator(`:not([data-word="${word}"])`)).first()
      : page.locator(`[data-testid="quiz-option"][data-word="${word}"]`);
    // First tap previews the option, the second one confirms it.
    await option.click();
    await option.click();
    await expect(option).toHaveClass(wrong.includes(i) ? /wrong/ : /correct/);
  }
}

/** Answers every card; cards whose 1-based number is in `wrong` get the wrong answer. */
export async function answerTrueFalse(
  page: Page,
  cards: number,
  wrong: number[] = [],
): Promise<void> {
  for (let i = 1; i <= cards; i++) {
    await expect(page.getByTestId('score-progress')).toContainText(`${i}/${cards}`);
    await expect(page.getByTestId('truefalse-true')).toBeEnabled();
    const correct =
      (await page.getByTestId('truefalse-card').getAttribute('data-correct')) === 'true';
    const sayTrue = wrong.includes(i) ? !correct : correct;
    await page.getByTestId(sayTrue ? 'truefalse-true' : 'truefalse-false').click();
    await expect(page.getByTestId('truefalse-true')).toBeDisabled();
  }
}

export async function matchPexeso(page: Page): Promise<void> {
  const pairs = new Set(
    await page
      .getByTestId('pexeso-card')
      .evaluateAll((cards) => cards.map((c) => c.getAttribute('data-pair'))),
  );
  for (const pair of pairs) {
    const cards = page.locator(`[data-testid="pexeso-card"][data-pair="${pair}"]`);
    await expect(cards).toHaveCount(2);
    await cards.nth(0).click();
    await cards.nth(1).click();
    await expect(cards.nth(0)).toHaveClass(/matched/);
    await expect(cards.nth(1)).toHaveClass(/matched/);
  }
}

/**
 * Memorizes the order, then sorts the cards by drag and drop (touch on touch
 * devices). Always drags at least once, even if the shuffle kept the order.
 */
export async function sortChain(page: Page): Promise<string[]> {
  await expect(page.getByTestId('chain-memorize-card').first()).toBeVisible();
  const order = await page
    .getByTestId('chain-memorize-card')
    .evaluateAll((cards) => cards.map((c) => c.getAttribute('data-word') ?? ''));
  await page.getByTestId('chain-start').click();
  const sortCards = page.getByTestId('chain-sort-card');
  await expect(sortCards).toHaveCount(order.length);
  const shuffled = await sortCards.evaluateAll((cards) =>
    cards.map((c) => c.getAttribute('data-word') ?? ''),
  );
  if (shuffled.every((word, i) => word === order[i])) {
    await dragCard(page, 0, 1);
    await expect(sortCards.nth(1)).toHaveAttribute('data-word', order[0]);
  }
  for (let target = 0; target < order.length; target++) {
    const current = await sortCards.evaluateAll((cards) =>
      cards.map((c) => c.getAttribute('data-word') ?? ''),
    );
    const from = current.indexOf(order[target]);
    if (from !== target) await dragCard(page, from, target);
    await expect(sortCards.nth(target)).toHaveAttribute('data-word', order[target]);
  }
  return order;
}

/** Drags a sort card with touch on touch devices, with the mouse elsewhere. */
async function dragCard(page: Page, from: number, to: number): Promise<void> {
  const cards = page.getByTestId('chain-sort-card');
  const touch = await page.evaluate(() => 'ontouchstart' in window);
  if (!touch) {
    await cards.nth(from).dragTo(cards.nth(to));
    return;
  }
  const box = await cards.nth(to).boundingBox();
  if (!box) throw new Error('drop target has no box');
  await cards.nth(from).evaluate(
    (source, point) => {
      const at = (x: number, y: number) =>
        new Touch({ identifier: 1, target: source, clientX: x, clientY: y });
      const start = source.getBoundingClientRect();
      const begin = at(start.x + start.width / 2, start.y + start.height / 2);
      const end = at(point.x, point.y);
      const fire = (type: string, t: Touch, active: Touch[]) =>
        source.dispatchEvent(
          new TouchEvent(type, {
            bubbles: true,
            cancelable: true,
            touches: active,
            targetTouches: active,
            changedTouches: [t],
          }),
        );
      fire('touchstart', begin, [begin]);
      fire('touchmove', end, [end]);
      fire('touchend', end, []);
    },
    { x: box.x + box.width / 2, y: box.y + box.height / 2 },
  );
}

export async function typeNumber(page: Page, value: string): Promise<void> {
  for (const digit of value) await page.getByTestId(`numpad-${digit}`).click();
  await page.getByTestId('numpad-confirm').click();
}

/** Sets a range input the way a drag of its thumb would. */
export async function setRange(page: Page, testid: string, value: string): Promise<void> {
  await page.getByTestId(testid).evaluate((input: HTMLInputElement, v) => {
    input.value = v;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }, value);
}

/** Weighs an amount with the cauldron spoons, largest spoon first. */
export async function weigh(page: Page, amount: number): Promise<void> {
  let left = amount;
  for (const size of [10, 5, 2, 1]) {
    const spoon = page.getByTestId(`spoon-${size}`);
    if ((await spoon.count()) === 0) continue;
    while (left >= size) {
      await spoon.click();
      left -= size;
    }
  }
  await expect(page.getByTestId('cauldron-measured')).toHaveText(String(amount));
}
