import { expect, type Page } from '@playwright/test';

/**
 * Play-through helpers. Every answer is read from data-* attributes the game
 * renders, never derived from a random seed.
 */

/**
 * Longer than any pause the app makes in one go: the longest answer flow
 * (effect, word and waits in Quiz, True/False, Speech; Math Learn's 2.2 s
 * after a wrong answer; the Cauldron's brew and its intro drops).
 */
export const LONGEST_PAUSE = 5000;

/**
 * Skips the app's pause after an action (an answer, a found pair, a brew) instead
 * of waiting it out: the fixture's page clock (fixtures.ts, option `clock`) runs
 * `ms` ahead at once. `runFor` fires every timer due in that time, also timers
 * started during the run, with promise continuations in between, so a whole
 * `runSteps` flow (wait, effect, word, wait) and what follows (next question,
 * results page) happens in one call. Call it right after the action and after
 * the assertions on the state the pause shows (time also moves the game timer
 * on by `ms`). A missed skip only means waiting in real time, as without the clock.
 */
export async function skipPause(page: Page, ms = LONGEST_PAUSE): Promise<void> {
  await page.clock.runFor(ms);
}

/** Pexeso waits this long before it marks two cards as a pair (Pexeso.svelte). */
const PEXESO_MATCH_PAUSE = 600;

/** The Cauldron waits this long after a brew before it tells how it went (CauldronGame.svelte). */
export const CAULDRON_BREW_PAUSE = 500;

/** A progress pill's look (GameProgress): a result, the round being played, or one to come. */
export type Pill = 'right' | 'wrong' | 'current' | 'future';

/** The game's progress shows `total` pills, the `n`-th (1-based) the round being played. */
export async function expectRound(page: Page, n: number, total: number): Promise<void> {
  const pills = page.getByTestId('progress-pill');
  await expect(pills).toHaveCount(total);
  await expect(pills.nth(n - 1)).toHaveAttribute('data-current', 'true');
  await expect(page.locator('[data-testid="progress-pill"][data-current]')).toHaveCount(1);
}

/** The `n`-th (1-based) progress pill's state. */
export async function expectPill(page: Page, n: number, state: Pill): Promise<void> {
  await expect(page.getByTestId('progress-pill').nth(n - 1)).toHaveAttribute('data-state', state);
}

/** Every progress pill's state, in order. */
export async function expectPills(page: Page, states: Pill[]): Promise<void> {
  const pills = page.getByTestId('progress-pill');
  await expect(pills).toHaveCount(states.length);
  await expect
    .poll(() => pills.evaluateAll((els) => els.map((el) => el.getAttribute('data-state'))))
    .toEqual(states);
}

/**
 * Answers `answers` of `total` questions, from question `from` on (1-based).
 * Questions whose 1-based number is in `wrong` get a wrong option.
 */
export async function answerQuiz(
  page: Page,
  answers: number,
  { total = answers, wrong = [] as number[], from = 1 } = {},
): Promise<void> {
  for (let i = from; i < from + answers; i++) {
    await expectRound(page, i, total);
    const word = await page.getByTestId('quiz-question').getAttribute('data-word');
    const options = page.getByTestId('quiz-option');
    const option = wrong.includes(i)
      ? options.and(page.locator(`:not([data-word="${word}"])`)).first()
      : page.locator(`[data-testid="quiz-option"][data-word="${word}"]`);
    // First tap previews the option, the second one confirms it.
    await option.click();
    await option.click();
    await expect(option).toHaveClass(wrong.includes(i) ? /wrong/ : /correct/);
    // The question card carries the result too (as True/False's card).
    await expect(page.getByTestId('quiz-question')).toHaveClass(
      wrong.includes(i) ? /\bis-wrong\b/ : /\bis-right\b/,
    );
    // The question's pill shows the answer at once.
    await expect(page.getByTestId('progress-pill').nth(i - 1)).toHaveAttribute(
      'data-state',
      wrong.includes(i) ? 'wrong' : 'right',
    );
    await skipPause(page);
  }
}

/** Answers every card; cards whose 1-based number is in `wrong` get the wrong answer. */
export async function answerTrueFalse(
  page: Page,
  cards: number,
  wrong: number[] = [],
): Promise<void> {
  for (let i = 1; i <= cards; i++) {
    await expectRound(page, i, cards);
    await expect(page.getByTestId('truefalse-true')).toBeEnabled();
    const correct =
      (await page.getByTestId('truefalse-card').getAttribute('data-correct')) === 'true';
    const sayTrue = wrong.includes(i) ? !correct : correct;
    await page.getByTestId(sayTrue ? 'truefalse-true' : 'truefalse-false').click();
    await expect(page.getByTestId('truefalse-true')).toBeDisabled();
    await expect(page.getByTestId('progress-pill').nth(i - 1)).toHaveAttribute(
      'data-state',
      wrong.includes(i) ? 'wrong' : 'right',
    );
    await skipPause(page);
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
    // Only up to the pair: after the last one the results follow.
    await skipPause(page, PEXESO_MATCH_PAUSE);
    await expect(cards.nth(0)).toHaveClass(/matched/);
    await expect(cards.nth(1)).toHaveClass(/matched/);
  }
  // The last pair's effect, then the results.
  await skipPause(page);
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

/** A wrong number for an answer: one less, or 1 for 0. */
export const wrongNumber = (answer: string): string =>
  String(answer === '0' ? 1 : Number(answer) - 1);

/**
 * Solves the pyramid on screen, tapping: writes every cell to fill (the ones
 * at the indexes in `wrong`, in screen order, wrong), checks, and when some
 * were wrong rewrites them right and checks again. The pause after a solved
 * pyramid is left to the caller.
 */
export async function solvePyramid(page: Page, wrong: number[] = []): Promise<void> {
  const cells = page.getByTestId('pyramid-cell');
  await expect(cells.first()).toBeVisible();
  const count = await cells.count();
  for (let i = 0; i < count; i++) {
    const answer = (await cells.nth(i).getAttribute('data-answer')) ?? '';
    await cells.nth(i).click();
    await typeNumber(page, wrong.includes(i) ? wrongNumber(answer) : answer);
  }
  await page.getByTestId('pyramid-check').click();
  if (wrong.length === 0) return;
  await expect(page.locator('[data-testid="pyramid-cell"].is-wrong')).toHaveCount(wrong.length);
  for (const i of wrong) {
    await cells.nth(i).click();
    await typeNumber(page, (await cells.nth(i).getAttribute('data-answer')) ?? '');
  }
  await page.getByTestId('pyramid-check').click();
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

// --- Kolik je hodin? (Prvouka) ---

export interface ClockTask {
  task: 'to-clock' | 'to-words';
  hours: number;
  minutes: number;
  /** to-words on a quarter with school forms: a form button and the hour said, no minutes. */
  school: boolean;
}

/** The round being played, from the game's data attributes (waits for a new round to show). */
export async function clockTask(page: Page): Promise<ClockTask> {
  const game = page.getByTestId('clock-game');
  await expect(page.getByTestId('clock-feedback')).toHaveCount(0);
  const [hours, minutes] = ((await game.getAttribute('data-time')) ?? '').split(':').map(Number);
  const task = (await game.getAttribute('data-task')) as ClockTask['task'];
  const school = (await game.getAttribute('data-school')) === 'true';
  return { task, hours, minutes, school };
}

/** The hour as said in words (13 → 1). */
export const twelve = (hours: number): number => hours % 12 || 12;

/** Types digits on the keypad. */
export async function pressDigits(page: Page, digits: string): Promise<void> {
  for (const digit of digits) await page.getByTestId(`numpad-${digit}`).click();
}

/** Sets the digital clock: hours (as given), a tap on the minutes, two minute digits, ✓. */
export async function setDigitalClock(page: Page, t: ClockTask, hours = String(t.hours)) {
  await pressDigits(page, hours);
  await page.getByTestId('clock-digital-minutes').click();
  await pressDigits(page, String(t.minutes).padStart(2, '0'));
  await page.getByTestId('numpad-confirm').click();
}

/** The part of the day of a digital time (docs/plans/clock.md), and its word. */
export function dayPartOf(hours: number): { id: string; word: string } {
  if (hours >= 5 && hours < 9) return { id: 'morning', word: 'ráno' };
  if (hours >= 9 && hours < 12) return { id: 'forenoon', word: 'dopoledne' };
  if (hours >= 12 && hours < 18) return { id: 'afternoon', word: 'odpoledne' };
  if (hours >= 18 && hours < 22) return { id: 'evening', word: 'večer' };
  return { id: 'night', word: 'v noci' };
}

/** The school form of a time on a quarter (docs/plans/clock.md): its button id and words before the hour. */
export const SCHOOL_FORMS: Record<number, { id: string; words: string; key: string }> = {
  0: { id: 'whole', words: '', key: 'c' },
  15: { id: 'quarter', words: 'čtvrt na', key: 't' },
  30: { id: 'half', words: 'půl', key: 'p' },
  45: { id: 'three-quarters', words: 'tři čtvrtě na', key: 'h' },
};

/** The hour a school form names: the next one for čtvrt, půl, tři čtvrtě (12:15 is "čtvrt na 1"). */
export const schoolHour = (t: { hours: number; minutes: number }): number =>
  twelve(t.minutes ? t.hours + 1 : t.hours);

/**
 * The time in words, written out here so a wrong noun form in the app fails the test;
 * with `school`, a quarter in its school form ("půl 8"), other times in hours and minutes.
 */
export function clockWords(t: ClockTask, digital: boolean, school = false): string {
  const form = (n: number, [one, few, many]: string[]) =>
    n === 1 ? one : n >= 2 && n <= 4 ? few : many;
  const h = twelve(t.hours);
  const quarter = school && t.minutes > 0 ? SCHOOL_FORMS[t.minutes] : undefined;
  const parts = quarter
    ? [`${quarter.words} ${schoolHour(t)}`]
    : [`${h} ${form(h, ['hodina', 'hodiny', 'hodin'])}`];
  if (t.minutes && !quarter)
    parts.push(`${t.minutes} ${form(t.minutes, ['minuta', 'minuty', 'minut'])}`);
  if (digital) parts.push(dayPartOf(t.hours).word);
  return parts.join(' ');
}

/**
 * Writes the time in words: hours, a tap on the minutes, the minutes (none on a whole hour),
 * the part of the day, ✓. A school round: the form, the hour said, the part of the day, ✓.
 */
export async function writeClockWords(page: Page, t: ClockTask, digital: boolean) {
  if (t.school) {
    await page.getByTestId(`clock-form-${SCHOOL_FORMS[t.minutes].id}`).click();
    await pressDigits(page, String(schoolHour(t)));
  } else {
    await pressDigits(page, String(twelve(t.hours)));
    await page.getByTestId('clock-words-minutes').click();
    if (t.minutes) await pressDigits(page, String(t.minutes));
  }
  if (digital) await page.getByTestId(`clock-part-${dayPartOf(t.hours).id}`).click();
  await page.getByTestId('numpad-confirm').click();
}

/** Sets the dial with its +/- buttons. */
export async function setDialByButtons(page: Page, t: ClockTask): Promise<void> {
  const dial = page.getByTestId('clock-dial');
  while (Number(await dial.getAttribute('data-hours')) !== twelve(t.hours))
    await page.getByTestId('clock-hour-inc').click();
  // The minute hand steps by 5 minutes, whatever the precision.
  while (Number(await dial.getAttribute('data-minutes')) !== t.minutes)
    await page.getByTestId('clock-minute-inc').click();
}

/** Handle ring radii and the half width of the settable dial, in SVG units (ClockDial). */
const HOUR_RING = 126;
const MINUTE_RING = 169;
export const DIAL_HALF = 194;

/** Where a handle of the dial sits at `angle` degrees (clockwise from 12), in page pixels. */
export async function ringPoint(page: Page, ring: 'hour' | 'minute', angle: number) {
  const box = (await page.getByTestId('clock-dial').boundingBox())!;
  const scale = box.width / (DIAL_HALF * 2);
  const r = (ring === 'hour' ? HOUR_RING : MINUTE_RING) * scale;
  const rad = (angle * Math.PI) / 180;
  return {
    x: box.x + box.width / 2 + r * Math.sin(rad),
    y: box.y + box.height / 2 - r * Math.cos(rad),
  };
}

/**
 * The centre of a handle of the dial, in page pixels, from where the dial puts it
 * (its `translate`), not from the handle's box: a precaution for drags right after
 * `skipPause`, when the box might still be where the previous round left it. To check
 * where a handle is drawn, measure its box instead.
 */
export async function handleCentre(page: Page, hand: 'hour' | 'minute') {
  const transform = await page.getByTestId(`clock-${hand}-handle`).getAttribute('transform');
  const [, x, y] = /translate\(([-\d.e]+)[ ,]+([-\d.e]+)\)/.exec(transform ?? '') ?? [];
  if (x === undefined) throw new Error(`no translate on the ${hand} handle: ${transform}`);
  const box = (await page.getByTestId('clock-dial').boundingBox())!;
  const scale = box.width / (DIAL_HALF * 2);
  return {
    x: box.x + box.width / 2 + Number(x) * scale,
    y: box.y + box.height / 2 + Number(y) * scale,
  };
}

/** Drags a handle with real mouse pointer events (down, several moves, up). */
export async function dragHandle(page: Page, hand: 'hour' | 'minute', angle: number) {
  const from = await handleCentre(page, hand);
  const to = await ringPoint(page, hand, angle);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 8 });
  await page.mouse.up();
}

/**
 * Sets the dial by dragging: the minute handle first, then the hour, to where its hand is
 * drawn: leaning with the minutes when it `follows` them, else at the numeral.
 */
export async function setDialByDragging(page: Page, t: ClockTask, follows = true): Promise<void> {
  await dragHandle(page, 'minute', t.minutes * 6);
  await dragHandle(page, 'hour', twelve(t.hours) * 30 + (follows ? t.minutes * 0.5 : 0));
  const dial = page.getByTestId('clock-dial');
  await expect(dial).toHaveAttribute('data-hours', String(twelve(t.hours)));
  await expect(dial).toHaveAttribute('data-minutes', String(t.minutes));
}

/** The angle of a hand of the dial, from its drawn line (degrees clockwise from 12). */
export async function handAngle(page: Page, hand: 'hour' | 'minute'): Promise<number> {
  const line = page.getByTestId(`clock-${hand}-hand`).first();
  const [x, y] = await Promise.all([line.getAttribute('x2'), line.getAttribute('y2')]);
  const deg = (Math.atan2(Number(x), -Number(y)) * 180) / Math.PI;
  return (Math.round((((deg % 360) + 360) % 360) * 10) / 10) % 360;
}

/**
 * Opens the settings on `path`, moves each stepper one step, reloads and
 * checks every stepper kept its new value.
 */
export async function steppersSurviveReload(
  page: Page,
  path: string,
  ids: string[],
): Promise<void> {
  await page.goto(path);
  await page.getByTestId('settings-toggle').click();
  const expected: Record<string, string> = {};
  for (const id of ids) expected[id] = await nudge(page, id);
  await page.reload();
  await page.getByTestId('settings-toggle').click();
  for (const id of ids) await expect(page.getByTestId(`${id}-value`)).toHaveValue(expected[id]);
}

/** Moves a settings stepper one step (down at its maximum) and returns the new value. */
export async function nudge(page: Page, id: string): Promise<string> {
  const input = page.getByTestId(`${id}-value`);
  const before = Number(await input.inputValue());
  const atMax = before >= Number(await input.getAttribute('max'));
  await page.getByTestId(atMax ? `${id}-dec` : `${id}-inc`).click();
  const after = String(atMax ? before - 1 : before + 1);
  await expect(input).toHaveValue(after);
  return after;
}
