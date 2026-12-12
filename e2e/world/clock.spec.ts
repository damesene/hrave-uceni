import type { Page } from '@playwright/test';
import { effectLog, expect, gradeStorage, MINIMAL_SETTINGS, synthLog, test } from '../fixtures';
import {
  expectRound,
  handleCentre,
  clockWords,
  dayPartOf,
  DIAL_HALF,
  clockTask,
  dragHandle,
  handAngle,
  pressDigits,
  schoolHour,
  SCHOOL_FORMS,
  ringPoint,
  setDialByButtons,
  setDialByDragging,
  setDigitalClock,
  skipPause,
  twelve,
  writeClockWords,
  type ClockTask,
  expectPill,
  expectPills,
} from '../play';

/** Prvouka, "Kolik je hodin?" (docs/plans/clock.md): grade 2 only. */

// Tests pin hours and minutes unless they set the school forms (the default) themselves.
const clockStorage = (settings: Record<string, string>) => ({
  ...MINIMAL_SETTINGS,
  'hrave-uceni:grade': '2',
  ...gradeStorage('2', {
    'world:clock-count': '3',
    'world:clock-wording': 'minutes',
    ...settings,
  }),
});

test.use({ storage: clockStorage({}) });

/** Plays every round of the game with `answer`, then checks the done screen. */
async function playAll(
  page: Page,
  answer: (t: ClockTask) => Promise<void>,
  { rounds = 3, expectTask }: { rounds?: number; expectTask?: ClockTask['task'] } = {},
): Promise<ClockTask[]> {
  const seen: ClockTask[] = [];
  for (let i = 1; i <= rounds; i++) {
    await expectRound(page, i, rounds);
    const t = await clockTask(page);
    if (expectTask) expect(t.task).toBe(expectTask);
    seen.push(t);
    await answer(t);
    await expect(page.getByTestId('clock-feedback')).toHaveText('✓ Správně!');
    await skipPause(page);
  }
  await expect(page.getByTestId('done-score')).toHaveText(`${rounds} / ${rounds}`);
  return seen;
}

test(
  'the Prvouka menu leads to the clock and its two faces',
  { tag: '@touch' },
  async ({ page }) => {
    await page.goto('/2');
    await page.getByTestId('subject-world').click();
    await expect(page).toHaveURL('/2/world');
    await expect(page.getByTestId('header-title')).toContainText('Prvouka');
    await page.getByTestId('menu-clock').click();
    await expect(page).toHaveURL('/2/world/clock');
    // Each face's card has its own icon: a small display, a clock with hands.
    await expect(page.getByTestId('menu-digital').locator('[data-icon]')).toHaveAttribute(
      'data-icon',
      'clock-digital',
    );
    await expect(page.getByTestId('menu-analog').locator('[data-icon]')).toHaveAttribute(
      'data-icon',
      'clock-analog',
    );
    await page.getByTestId('menu-digital').click();
    await expect(page).toHaveURL('/2/world/clock/digital');
    await page.getByTestId('header-back').click();
    await page.getByTestId('menu-analog').click();
    await expect(page).toHaveURL('/2/world/clock/analog');
  },
);

test(
  'to-clock, digital: set every time with the keypad; effects and the timer',
  { tag: '@touch' },
  async ({ page }) => {
    // The fixture's page clock: the timer is checked without waiting.
    await page.goto('/2/world/clock/digital');
    const timerEl = page.getByTestId('header-timer');
    await expect(timerEl).toBeVisible();
    await page.clock.runFor(3000);
    await expect(timerEl).toContainText('00:03');
    await expect(page.getByTestId('clock-instruction')).toHaveText('Napiš čas:');
    const seen = await playAll(
      page,
      async (t) => {
        // The exact words (noun forms included) and the part of the day; its icon after them.
        await expect(page.getByTestId('clock-prompt-text')).toHaveText(clockWords(t, true));
        await expect(page.getByTestId('clock-prompt-icon')).toBeVisible();
        await setDigitalClock(page, t);
      },
      { expectTask: 'to-clock' },
    );
    for (const t of seen) {
      expect(t.hours).toBeGreaterThanOrEqual(0);
      expect(t.hours).toBeLessThanOrEqual(23);
      expect(t.minutes % 15).toBe(0);
    }
    await expect.poll(() => effectLog(page)).toEqual(['correct', 'correct', 'correct', 'finish']);
    // The timer stops on the done screen: time passes, the timer does not.
    const time = await timerEl.textContent();
    await page.clock.runFor(5000);
    await expect(timerEl).toHaveText(time ?? '');
  },
);

test('to-clock, digital: a leading zero is optional; a wrong time is marked, never told', async ({
  page,
}) => {
  await page.goto('/2/world/clock/digital');
  // Round 1: wrong (the hour one off), then corrected.
  const first = await clockTask(page);
  const right = `${first.hours}:${String(first.minutes).padStart(2, '0')}`;
  const wrongHour = first.hours === 23 ? 22 : first.hours + 1;
  await setDigitalClock(page, first, String(wrongHour));
  const feedback = page.getByTestId('clock-feedback');
  await expect(feedback).toHaveText('✗ Zkus to znovu');
  // The child's answer stays, the wrong part is red, and the right time shows nowhere.
  const digital = page.getByTestId('clock-digital');
  await expect(digital).toHaveAttribute(
    'data-time',
    `${wrongHour}:${String(first.minutes).padStart(2, '0')}`,
  );
  await expect(page.getByTestId('clock-digital-hours')).toHaveAttribute('data-wrong', 'true');
  await expect(page.getByTestId('clock-digital-minutes')).toHaveAttribute('data-wrong', 'false');
  await expect(page.getByTestId('clock-game')).not.toContainText(right);
  // Past the pause after the answer: nothing changes by itself.
  await skipPause(page);
  await expect(digital).toHaveAttribute(
    'data-time',
    `${wrongHour}:${String(first.minutes).padStart(2, '0')}`,
  );
  await expect(page.getByTestId('clock-game')).not.toContainText(right);
  // The hours are selected: the next digits replace them; the mark and the message go.
  await expect(page.getByTestId('clock-digital-hours')).toHaveAttribute('aria-pressed', 'true');
  // The whole value blinks: the next digit replaces it (a full field has no "_" to blink).
  await expect(page.getByTestId('clock-digital-hours').locator('.caret')).toHaveCount(
    String(wrongHour).length,
  );
  await pressDigits(page, String(first.hours));
  await expect(page.getByTestId('clock-digital-hours')).toHaveAttribute('data-wrong', 'false');
  await expect(feedback).toHaveCount(0);
  await expectRound(page, 1, 3);
  if ((await page.getByTestId('clock-digital-hours').getAttribute('aria-pressed')) === 'true')
    await page.getByTestId('numpad-confirm').click();
  await page.getByTestId('numpad-confirm').click();
  await expect(feedback).toHaveText('✓ Správně!');
  await skipPause(page);
  // Rounds 2 and 3, a one-digit hour typed with a leading zero.
  for (let i = 2; i <= 3; i++) {
    await expectRound(page, i, 3);
    const t = await clockTask(page);
    await setDigitalClock(page, t, String(t.hours).padStart(2, '0'));
    await expect(feedback).toHaveText('✓ Správně!');
    await skipPause(page);
  }
  // Only first tries score.
  await expect(page.getByTestId('done-score')).toHaveText('2 / 3');
  await expect
    .poll(() => effectLog(page))
    .toEqual(['wrong', 'correct', 'correct', 'correct', 'finish']);
  // Play again: the score starts afresh (three first tries now).
  await page.getByTestId('done-restart').click();
  await playAll(page, (t) => setDigitalClock(page, t));
  await expect(page.getByTestId('done-score')).toHaveText('3 / 3');
});

test('to-clock, digital: ✓ moves from the hours to the minutes, ⌫ goes back', async ({ page }) => {
  await page.goto('/2/world/clock/digital');
  const digital = page.getByTestId('clock-digital');
  // The parts are labelled; the selected one is marked.
  await expect(page.getByTestId('clock-digital')).toContainText('hodiny');
  await expect(page.getByTestId('clock-digital')).toContainText('minuty');
  await expect(page.getByTestId('clock-hint')).toHaveCount(0);
  await pressDigits(page, '1');
  await expect(digital).toHaveAttribute('data-time', '1:');
  await expect(page.getByTestId('clock-digital-hours')).toHaveAttribute('aria-pressed', 'true');
  // A lone 1 may become 10 to 19: the game says how to go on.
  await expect(page.getByTestId('clock-hint')).toHaveText('Zmáčkni ✓ nebo ťukni na minuty');
  await page.getByTestId('numpad-confirm').click();
  await expect(page.getByTestId('clock-digital-minutes')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('clock-hint')).toHaveCount(0);
  await pressDigits(page, '3');
  await page.getByTestId('numpad-back').click();
  await page.getByTestId('numpad-back').click();
  await expect(digital).toHaveAttribute('data-time', ':');
  // A first digit 3 to 9 cannot start a two-digit hour: the minutes come next by themselves.
  await pressDigits(page, '715');
  await expect(digital).toHaveAttribute('data-time', '7:15');
});

// A phone has no keys: the same rounds with the +/- buttons alone.
test(
  'to-clock, analog: set every time with the +/- buttons',
  { tag: '@touch' },
  async ({ page }) => {
    await page.goto('/2/world/clock/analog');
    await playAll(
      page,
      async (t) => {
        await setDialByButtons(page, t);
        await page.getByTestId('clock-confirm').click();
      },
      { expectTask: 'to-clock' },
    );
  },
);

test('to-clock, analog: set every time with the +/- buttons and the keyboard', async ({ page }) => {
  await page.goto('/2/world/clock/analog');
  const dial = page.getByTestId('clock-dial');
  // From 12:00.
  await expect(dial).toHaveAttribute('data-hours', '12');
  await expect(dial).toHaveAttribute('data-minutes', '0');
  await expect(page.getByTestId('clock-instruction')).toHaveText('Nastav hodiny:');
  // The keys: ↑↓ hours, ←→ minutes by 5 (whatever the precision); minutes never change the hour.
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowLeft');
  await expect(dial).toHaveAttribute('data-hours', '1');
  await expect(dial).toHaveAttribute('data-minutes', '55');
  await page.keyboard.press('ArrowRight');
  await expect(dial).toHaveAttribute('data-hours', '1');
  await expect(dial).toHaveAttribute('data-minutes', '0');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await expect(dial).toHaveAttribute('data-hours', '11');

  let round = 0;
  await playAll(
    page,
    async (t) => {
      // The analog words have no part of the day.
      await expect(page.getByTestId('clock-prompt-text')).toHaveText(clockWords(t, false));
      await expect(page.getByTestId('clock-prompt-icon')).toHaveCount(0);
      await setDialByButtons(page, t);
      // Enter answers the first round (nothing focused), ✓ the others.
      if (round++ === 0) {
        await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
        await page.keyboard.press('Enter');
      } else await page.getByTestId('clock-confirm').click();
    },
    { expectTask: 'to-clock' },
  );
});

test('Enter on a focused button presses that button, it does not answer', async ({ page }) => {
  await page.goto('/2/world/clock/analog');
  const dial = page.getByTestId('clock-dial');
  await page.getByTestId('clock-hour-inc').focus();
  await page.keyboard.press('Enter');
  await expect(dial).toHaveAttribute('data-hours', '1');
  await page.keyboard.press('Enter');
  await expect(dial).toHaveAttribute('data-hours', '2');
  await expect(page.getByTestId('clock-feedback')).toHaveCount(0);
  expect(await effectLog(page)).toEqual([]);
});

test(
  'to-clock, analog: set every time by dragging the handles',
  { tag: '@touch' },
  async ({ page }) => {
    await page.goto('/2/world/clock/analog');
    const dial = page.getByTestId('clock-dial');
    // Dragging the minute handle all round leaves the hour alone.
    await dragHandle(page, 'minute', 270);
    await expect(dial).toHaveAttribute('data-minutes', '45');
    await expect(dial).toHaveAttribute('data-hours', '12');
    // The hour hand leans with the minutes: at :45 a drag along the hand of 3 means 3.
    await dragHandle(page, 'hour', 108);
    await expect(dial).toHaveAttribute('data-hours', '3');
    // Pointing at a numeral gives that hour, whatever the minutes: 1 at :45 is 1:45.
    await dragHandle(page, 'hour', 30);
    await expect(dial).toHaveAttribute('data-hours', '1');
    await dragHandle(page, 'hour', 90);
    await expect(dial).toHaveAttribute('data-hours', '3');
    // The right mouse button does not drag.
    const from = await handleCentre(page, 'hour');
    const to = await ringPoint(page, 'hour', 200);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down({ button: 'right' });
    await page.mouse.move(to.x, to.y, { steps: 6 });
    await page.mouse.up({ button: 'right' });
    await expect(dial).toHaveAttribute('data-hours', '3');
    // A press away from both handles does nothing.
    const off = await ringPoint(page, 'minute', 200);
    await page.mouse.click(off.x, off.y - 40);
    await expect(dial).toHaveAttribute('data-hours', '3');

    await playAll(page, async (t) => {
      await setDialByDragging(page, t);
      await page.getByTestId('clock-confirm').click();
    });
  },
);

test("to-clock, analog: a wrong time keeps the child's hands and marks the wrong one", async ({
  page,
}) => {
  await page.goto('/2/world/clock/analog');
  const t = await clockTask(page);
  const dial = page.getByTestId('clock-dial');
  const before = (await dial.boundingBox())!;
  // One hour off the answer.
  await setDialByButtons(page, t);
  await page.getByTestId('clock-hour-inc').click();
  const childHour = String((twelve(t.hours) % 12) + 1);
  await page.getByTestId('clock-confirm').click();
  await expect(page.getByTestId('clock-feedback')).toHaveText('✗ Zkus to znovu');
  // The round's pill turns wrong at once, and stays the round being played.
  await expectPill(page, 1, 'wrong');
  await expectRound(page, 1, 3);
  // The hands stay where the child left them; only the hour is marked, without the answer.
  await expect(dial).toHaveAttribute('data-hours', childHour);
  await expect(dial).toHaveAttribute('data-minutes', String(t.minutes));
  await expect(page.getByTestId('clock-hour-handle')).toHaveAttribute('data-wrong', 'true');
  await expect(page.getByTestId('clock-minute-handle')).toHaveAttribute('data-wrong', 'false');
  await expect(page.getByTestId('clock-hour-control')).toContainText('✗');
  // Screen readers hear "špatně", not a bare ✗.
  const control = await page.getByTestId('clock-hour-control').ariaSnapshot();
  expect(control).toContain('špatně');
  expect(control).not.toContain('✗');
  await expect(page.getByTestId('clock-minute-control')).not.toContainText('✗');
  // The settable dial keeps its size and its handles all round.
  expect((await dial.boundingBox())!.width).toBeCloseTo(before.width, 0);
  // Past the pause after the answer: nothing changes by itself.
  await skipPause(page);
  await expect(dial).toHaveAttribute('data-hours', childHour);
  // The child corrects the hour: its mark goes.
  await page.getByTestId('clock-hour-dec').click();
  await expect(page.getByTestId('clock-hour-handle')).toHaveAttribute('data-wrong', 'false');
  await expect(page.getByTestId('clock-feedback')).toHaveCount(0);
  await page.getByTestId('clock-confirm').click();
  await expect(page.getByTestId('clock-feedback')).toHaveText('✓ Správně!');
  expect((await dial.boundingBox())!.width).toBeCloseTo(before.width, 0);
  await expect(page.getByTestId('clock-hour-handle')).toBeAttached();
  // Right on the second try: the first try counts, the pill stays wrong.
  await skipPause(page);
  await expectPills(page, ['wrong', 'current', 'future']);
});

test(
  'nothing jumps when a round is answered: the clock and the buttons keep their place',
  { tag: '@touch' },
  async ({ page }) => {
    await page.goto('/2/world/clock/analog');
    const t = await clockTask(page);
    const box = async (id: string) => (await page.getByTestId(id).boundingBox())!;
    const [dial, confirm] = [await box('clock-dial'), await box('clock-confirm')];
    await setDialByButtons(page, t);
    await page.getByTestId('clock-confirm').click();
    await expect(page.getByTestId('clock-feedback')).toHaveText('✓ Správně!');
    // While "Správně" shows, the clock keeps its size and place, the button area its place.
    const dialNow = await box('clock-dial');
    expect(dialNow.width).toBeCloseTo(dial.width, 0);
    expect(dialNow.y).toBeCloseTo(dial.y, 0);
    expect((await box('clock-confirm')).y).toBeCloseTo(confirm.y, 0);
  },
);

test.describe('to-words', () => {
  test.use({ storage: clockStorage({ 'world:clock-direction': 'to-words' }) });

  test(
    'digital: write every time, with the part of the day',
    { tag: '@touch' },
    async ({ page }) => {
      await page.goto('/2/world/clock/digital');
      await playAll(
        page,
        async (t) => {
          await expect(page.getByTestId('clock-prompt')).toHaveCount(0);
          await expect(page.getByTestId('clock-digital')).toHaveAttribute(
            'data-time',
            `${t.hours}:${String(t.minutes).padStart(2, '0')}`,
          );
          await writeClockWords(page, t, true);
        },
        { expectTask: 'to-words' },
      );
      await expect.poll(() => effectLog(page)).toEqual(['correct', 'correct', 'correct', 'finish']);
    },
  );

  test('digital: the wrong part of the day is marked, never told; letters choose a part', async ({
    page,
  }) => {
    await page.goto('/2/world/clock/digital');
    await expect(page.getByTestId('clock-instruction')).toHaveText('Kolik je hodin?');
    const t = await clockTask(page);
    const right = dayPartOf(t.hours).id;
    const wrong = right === 'evening' ? 'morning' : 'evening';
    await pressDigits(page, String(twelve(t.hours)));
    await page.getByTestId('clock-words-minutes').click();
    if (t.minutes) await pressDigits(page, String(t.minutes));
    // ✓ waits for the part of the day.
    await expect(page.getByTestId('numpad-confirm')).toBeDisabled();
    // Keys R, D, O, V, N choose it.
    await page.keyboard.press(wrong === 'evening' ? 'v' : 'r');
    await expect(page.getByTestId(`clock-part-${wrong}`)).toHaveAttribute('aria-pressed', 'true');
    await page.getByTestId('numpad-confirm').click();
    const feedback = page.getByTestId('clock-feedback');
    await expect(feedback).toHaveText('✗ Zkus to znovu');
    // The choice stays and is marked red; the numbers were right and are not marked.
    await expect(page.getByTestId(`clock-part-${wrong}`)).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('clock-parts')).toHaveAttribute('data-wrong', 'true');
    await expect(page.getByTestId('clock-words-hours')).toHaveAttribute('data-wrong', 'false');
    await expect(page.getByTestId('clock-words-minutes')).toHaveAttribute('data-wrong', 'false');
    await expect(page.getByTestId('clock-words-hours')).toHaveText(String(twelve(t.hours)));
    // The right part by its key: the mark goes; then the answer is right.
    const key = { morning: 'r', forenoon: 'd', afternoon: 'o', evening: 'v', night: 'n' }[right]!;
    await page.keyboard.press(key.toUpperCase());
    await expect(page.getByTestId(`clock-part-${right}`)).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('clock-parts')).toHaveAttribute('data-wrong', 'false');
    await page.getByTestId('numpad-confirm').click();
    await expect(feedback).toHaveText('✓ Správně!');
  });

  test('a digit that changes nothing keeps "Zkus to znovu" and the marks', async ({ page }) => {
    await page.goto('/2/world/clock/digital');
    const t = await clockTask(page);
    const right = dayPartOf(t.hours).id;
    const wrong = right === 'evening' ? 'morning' : 'evening';
    await pressDigits(page, String(twelve(t.hours)));
    await page.getByTestId('clock-words-minutes').click();
    // Two digits: the minutes field is full.
    await pressDigits(page, String(t.minutes).padStart(2, '0'));
    await page.getByTestId(`clock-part-${wrong}`).click();
    await page.getByTestId('numpad-confirm').click();
    const feedback = page.getByTestId('clock-feedback');
    await expect(feedback).toHaveText('✗ Zkus to znovu');
    // Only the part was wrong: the full minutes stay selected; one more digit does not fit.
    await pressDigits(page, '7');
    await expect(page.getByTestId('clock-words-minutes')).toHaveText(
      String(t.minutes).padStart(2, '0'),
    );
    await expect(feedback).toHaveText('✗ Zkus to znovu');
    await expect(page.getByTestId('clock-parts')).toHaveAttribute('data-wrong', 'true');
  });

  test('digital: a chosen part of the day has no focus ring after a click', async ({ page }) => {
    await page.goto('/2/world/clock/digital');
    const button = page.getByTestId('clock-part-morning');
    await button.click();
    const look = await button.evaluate((el) => {
      const style = getComputedStyle(el);
      return { outline: style.outlineStyle, border: style.borderTopColor };
    });
    expect(look.outline).toBe('none');
    // Not the dark purple frame that read like a focus ring.
    expect(look.border).not.toBe('rgb(124, 58, 237)');
  });

  test(
    'analog: write every time; the words follow the numbers',
    { tag: '@touch' },
    async ({ page }) => {
      await page.goto('/2/world/clock/analog');
      const hoursNoun = page.getByTestId('clock-words-hours-noun');
      const minutesNoun = page.getByTestId('clock-words-minutes-noun');
      await expect(hoursNoun).toHaveText('hodin');
      await expect(minutesNoun).toHaveText('minut');
      await pressDigits(page, '1');
      await expect(hoursNoun).toHaveText('hodina');
      await page.getByTestId('numpad-back').click();
      await pressDigits(page, '3');
      await expect(hoursNoun).toHaveText('hodiny');
      // 3 completes the hour: the minutes are next.
      await pressDigits(page, '1');
      await expect(minutesNoun).toHaveText('minuta');
      await pressDigits(page, '5');
      await expect(minutesNoun).toHaveText('minut');
      // Tapping the hours selects them: the next digit replaces them.
      await page.getByTestId('clock-words-hours').click();
      await pressDigits(page, '5');
      await expect(hoursNoun).toHaveText('hodin');
      await expect(page.getByTestId('clock-part-morning')).toHaveCount(0);
      await page.getByTestId('clock-words-hours').click();
      await page.getByTestId('numpad-back').click();
      await page.getByTestId('clock-words-minutes').click();
      await page.getByTestId('numpad-back').click();
      await page.getByTestId('numpad-back').click();
      await page.getByTestId('numpad-back').click();

      await playAll(page, (t) => writeClockWords(page, t, false), { expectTask: 'to-words' });
    },
  );
});

test.describe('whole hours', () => {
  test.use({
    storage: clockStorage({ 'world:clock-direction': 'to-words', 'world:clock-precision': '60' }),
  });

  test('take the minutes empty or 0', async ({ page }) => {
    await page.goto('/2/world/clock/analog');
    let round = 0;
    await playAll(page, async (t) => {
      expect(t.minutes).toBe(0);
      await pressDigits(page, String(t.hours));
      await page.getByTestId('clock-words-minutes').click();
      if (round++ % 2) await pressDigits(page, '0');
      await page.getByTestId('numpad-confirm').click();
    });
  });
});

test.describe('mixed', () => {
  test.use({
    storage: clockStorage({ 'world:clock-direction': 'mixed', 'world:clock-count': '10' }),
  });

  // A fixed random source, so the draw of tasks is the same on every run.
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      let a = 20261211;
      Math.random = () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    });
  });

  test('each round sets the clock or writes words, as drawn', async ({ page }) => {
    await page.goto('/2/world/clock/digital');
    const seen = await playAll(
      page,
      (t) => (t.task === 'to-clock' ? setDigitalClock(page, t) : writeClockWords(page, t, true)),
      { rounds: 10 },
    );
    const tasks = seen.map((t) => t.task);
    expect(new Set(tasks)).toEqual(new Set(['to-clock', 'to-words']));
    // Drawn, not alternating.
    expect(tasks.some((task, i) => i > 0 && task === tasks[i - 1])).toBe(true);
  });

  test('analog plays both tasks too', async ({ page }) => {
    await page.goto('/2/world/clock/analog');
    await playAll(
      page,
      async (t) => {
        if (t.task === 'to-words') return writeClockWords(page, t, false);
        await setDialByButtons(page, t);
        await page.getByTestId('clock-confirm').click();
      },
      { rounds: 10 },
    );
  });
});

test.describe('with nothing stored', () => {
  test.use({ storage: { ...MINIMAL_SETTINGS, 'hrave-uceni:grade': '2' } });

  test('the school forms are the default way of writing the time', async ({ page }) => {
    await page.goto('/2/world/clock');
    await page.getByTestId('settings-toggle').click();
    await expect(page.getByTestId('setting-world-clock-wording-quarters')).toHaveClass(/active/);
  });
});

test('settings are kept and used by the game', async ({ page }) => {
  await page.goto('/2/world/clock');
  await page.getByTestId('settings-toggle').click();
  await page.getByTestId('setting-world-clock-direction-to-words').click();
  await page.getByTestId('setting-world-clock-precision-30').click();
  await expect(page.getByText('Celé hodiny a půlhodiny')).toBeVisible();
  await page.getByTestId('setting-world-clock-count-inc').click();
  // Hours and minutes, the hour hand moving with the minutes, until changed.
  await expect(page.getByTestId('setting-world-clock-wording-minutes')).toHaveClass(/active/);
  await expect(page.getByTestId('setting-world-clock-hour-follows')).toBeChecked();
  await expect(page.getByText('Jako na opravdových hodinách')).toBeVisible();
  await page.getByTestId('setting-world-clock-wording-quarters').click();
  await expect(page.getByText('čtvrt na 8, půl 8, tři čtvrtě na 8')).toBeVisible();
  // The real checkbox is hidden; the child taps the styled switch around it.
  await page.getByTestId('setting-world-clock-hour-follows').locator('..').click();
  await expect(page.getByText('Ukazuje přesně na celou hodinu')).toBeVisible();
  await page.reload();
  await page.getByTestId('settings-toggle').click();
  await expect(page.getByTestId('setting-world-clock-direction-to-words')).toHaveClass(/active/);
  await expect(page.getByTestId('setting-world-clock-precision-30')).toHaveClass(/active/);
  await expect(page.getByTestId('setting-world-clock-count-value')).toHaveValue('4');
  await expect(page.getByTestId('setting-world-clock-wording-quarters')).toHaveClass(/active/);
  await expect(page.getByTestId('setting-world-clock-hour-follows')).not.toBeChecked();
  expect(
    await page.evaluate(() => localStorage.getItem('hrave-uceni:grade-2:world:clock-direction')),
  ).toBe('to-words');
  expect(
    await page.evaluate(() => localStorage.getItem('hrave-uceni:grade-2:world:clock-wording')),
  ).toBe('quarters');
  expect(
    await page.evaluate(() => localStorage.getItem('hrave-uceni:grade-2:world:clock-hour-follows')),
  ).toBe('false');

  await page.getByTestId('menu-analog').click();
  await expectRound(page, 1, 4);
  await playAll(
    page,
    async (t) => {
      expect([0, 30]).toContain(t.minutes);
      // School forms: every time at half-hour precision is on a quarter; the hour hand is pinned.
      expect(t.school).toBe(true);
      expect(await handAngle(page, 'hour')).toBe((t.hours % 12) * 30);
      await writeClockWords(page, t, false);
    },
    { rounds: 4, expectTask: 'to-words' },
  );
});

test.describe('reading the time aloud', () => {
  // Web Speech that keeps talking until the test ends the phrase.
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      const pending: { onend: (() => void) | null }[] = [];
      const synth = window.speechSynthesis as unknown as {
        speak: (u: { text: string; onend: (() => void) | null }) => void;
      };
      const log = (window as unknown as { __synthLog: string[] }).__synthLog;
      synth.speak = (u) => {
        log.push(u.text);
        pending.push(u);
      };
      (window as unknown as { __endSpeech: () => void }).__endSpeech = () =>
        pending.shift()?.onend?.();
    });
  });

  test('tapping the words reads them in Czech, highlighted, and not twice at once', async ({
    page,
  }) => {
    await page.goto('/2/world/clock/digital');
    const t = await clockTask(page);
    const prompt = page.getByTestId('clock-prompt');
    await expect(prompt).not.toHaveClass(/speaking/);
    await prompt.click();
    await expect(prompt).toHaveClass(/speaking/);
    // The same card again while it speaks: nothing new.
    await prompt.click();
    expect(await synthLog(page)).toHaveLength(1);
    const said = (await synthLog(page))[0];
    expect(said).toContain(dayPartOf(t.hours).word);
    // The icon is shown, never said.
    expect(said).not.toMatch(/\p{Extended_Pictographic}/u);
    // Numbers are said as words ("jedna hodina"), not digits.
    expect(said).not.toMatch(/\d/);
    expect(said).toMatch(/hodin/);
    await page.evaluate(() => (window as unknown as { __endSpeech: () => void }).__endSpeech());
    await expect(prompt).not.toHaveClass(/speaking/);
    await prompt.click();
    expect(await synthLog(page)).toHaveLength(2);
  });

  test.describe('in school forms', () => {
    test.use({
      storage: clockStorage({ 'world:clock-wording': 'quarters', 'world:clock-precision': '15' }),
    });

    test('a quarter is said with proper words: čtvrt na osm, půl osmé', async ({ page }) => {
      // A round on :15, :30 or :45 (a whole hour is said in hours, checked elsewhere).
      let t = { hours: 0, minutes: 0 };
      for (let i = 0; i < 20 && t.minutes === 0; i++) {
        await page.goto('/2/world/clock/digital');
        t = await clockTask(page);
      }
      expect(t.minutes).not.toBe(0);
      await page.getByTestId('clock-prompt').click();
      const said = (await synthLog(page))[0];
      const next = [
        'jednu',
        'dvě',
        'tři',
        'čtyři',
        'pět',
        'šest',
        'sedm',
        'osm',
        'devět',
        'deset',
        'jedenáct',
        'dvanáct',
      ];
      const half = [
        'jedné',
        'druhé',
        'třetí',
        'čtvrté',
        'páté',
        'šesté',
        'sedmé',
        'osmé',
        'deváté',
        'desáté',
        'jedenácté',
        'dvanácté',
      ];
      const h = schoolHour(t) - 1;
      const start = {
        15: `čtvrt na ${next[h]}`,
        30: `půl ${half[h]}`,
        45: `tři čtvrtě na ${next[h]}`,
      }[t.minutes];
      expect(said).toBe(`${start} ${dayPartOf(t.hours).word}`);
      expect(said).not.toMatch(/\d|minut/);
    });
  });
});

test.describe('a 360px phone', { tag: '@touch' }, () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true });

  const noSideScroll = async (page: Page) =>
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      360,
    );

  test('the grade page shows Prvouka without scrolling', async ({ page }) => {
    await page.goto('/2');
    await expect(page.getByTestId('subject-world')).toBeInViewport({ ratio: 1 });
    await noSideScroll(page);
  });

  test('menus and every game screen fit the width', async ({ page }) => {
    await page.goto('/2/world');
    await noSideScroll(page);
    await page.goto('/2/world/clock');
    await page.getByTestId('settings-toggle').click();
    await noSideScroll(page);
    // The long toggles stay inside the settings panel.
    for (const id of [
      'setting-world-clock-direction-mixed',
      'setting-world-clock-precision-5',
      'setting-world-clock-wording-quarters',
      'setting-world-clock-hour-follows',
    ]) {
      // The switch's checkbox is hidden (0x0): measure the visible switch around it.
      const control = page.getByTestId(id);
      const visible = id.endsWith('hour-follows') ? control.locator('..') : control;
      const box = (await visible.boundingBox())!;
      expect(box.x + box.width).toBeLessThanOrEqual(360 - 16);
    }
    for (const direction of ['to-clock', 'to-words']) {
      await page.evaluate(
        (d) => localStorage.setItem('hrave-uceni:grade-2:world:clock-direction', d),
        direction,
      );
      for (const kind of ['digital', 'analog']) {
        await page.goto(`/2/world/clock/${kind}`);
        await expect(page.getByTestId('clock-game')).toBeVisible();
        await noSideScroll(page);
      }
    }
  });

  test('the handles are inside the screen, apart, and big enough to touch', async ({ page }) => {
    await page.goto('/2/world/clock/analog');
    const hour = (await page.getByTestId('clock-hour-handle').boundingBox())!;
    const minute = (await page.getByTestId('clock-minute-handle').boundingBox())!;
    for (const box of [hour, minute]) {
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(360);
      // The touch area of a handle.
      expect(box.width).toBeGreaterThanOrEqual(44);
    }
    // At 12:00 both point up: the minute handle sits further out, the knobs do not overlap.
    const knobs = page.locator('.knob');
    const [hk, mk] = [(await knobs.nth(0).boundingBox())!, (await knobs.nth(1).boundingBox())!];
    expect(mk.y + mk.height).toBeLessThanOrEqual(hk.y);
    // Both hands show even when they overlap (12:00): beside the thin minute hand the wide hour
    // hand is on top, and above the short hour hand only the minute hand.
    const dial = (await page.getByTestId('clock-dial').boundingBox())!;
    const unit = dial.width / (DIAL_HALF * 2);
    const topmost = (dx: number, dy: number) =>
      page.evaluate(
        ([x, y]) => document.elementFromPoint(x, y)?.getAttribute('data-testid'),
        [dial.x + dial.width / 2 + dx * unit, dial.y + dial.height / 2 + dy * unit],
      );
    expect(await topmost(6, -20)).toBe('clock-hour-hand');
    expect(await topmost(-6, -20)).toBe('clock-hour-hand');
    expect(await topmost(0, -20)).toBe('clock-minute-hand');
    expect(await topmost(0, -50)).toBe('clock-minute-hand');
    for (const id of ['clock-hour-dec', 'clock-minute-inc', 'clock-confirm']) {
      const box = (await page.getByTestId(id).boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(44);
    }
    // The knobs are big enough to see (at least 32 px), the touch area at least 48 px.
    for (const box of [hk, mk]) expect(box.width).toBeGreaterThanOrEqual(32);
    for (const box of [hour, minute]) expect(box.width).toBeGreaterThanOrEqual(48);
    // The hour hand is wide enough to show beside the minute hand (e.g. at 9:50).
    expect(Number(await page.getByTestId('clock-hour-hand').getAttribute('stroke-width'))).toBe(18);
    // At 3:15 the knobs are close, but they do not overlap either.
    for (let i = 0; i < 3; i++) await page.getByTestId('clock-hour-inc').click();
    for (let i = 0; i < 3; i++) await page.getByTestId('clock-minute-inc').click();
    await expect(page.getByTestId('clock-dial')).toHaveAttribute('data-minutes', '15');
    const [a, b] = [(await knobs.nth(0).boundingBox())!, (await knobs.nth(1).boundingBox())!];
    const gap = Math.hypot(
      a.x + a.width / 2 - (b.x + b.width / 2),
      a.y + a.height / 2 - (b.y + b.height / 2),
    );
    expect(gap).toBeGreaterThan(a.width / 2 + b.width / 2);
  });

  test('every screen fits the height of the phone, also with the messages', async ({ page }) => {
    await page.goto('/2/world/clock/analog');
    const bottom = async (id: string) => {
      const box = (await page.getByTestId(id).boundingBox())!;
      return box.y + box.height;
    };
    expect(await bottom('clock-confirm')).toBeLessThanOrEqual(740);
    await page.getByTestId('clock-confirm').click();
    expect(await bottom('clock-confirm')).toBeLessThanOrEqual(740);
  });

  test('a finger drags the handles (touch events)', async ({ page }) => {
    await page.goto('/2/world/clock/analog');
    const cdp = await page.context().newCDPSession(page);
    const touch = async (
      type: 'touchStart' | 'touchMove' | 'touchEnd',
      p?: { x: number; y: number },
    ) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: p ? [{ x: p.x, y: p.y }] : [],
      });
    const drag = async (hand: 'hour' | 'minute', angle: number) => {
      const from = await handleCentre(page, hand);
      const to = await ringPoint(page, hand, angle);
      await touch('touchStart', from);
      for (let i = 1; i <= 6; i++)
        await touch('touchMove', {
          x: from.x + ((to.x - from.x) * i) / 6,
          y: from.y + ((to.y - from.y) * i) / 6,
        });
      await touch('touchEnd');
    };
    const scrollBefore = await page.evaluate(() => window.scrollY);
    await drag('minute', 180);
    await drag('hour', 4 * 30 + 15);
    const dial = page.getByTestId('clock-dial');
    await expect(dial).toHaveAttribute('data-minutes', '30');
    await expect(dial).toHaveAttribute('data-hours', '4');
    // The page did not scroll under the finger.
    expect(await page.evaluate(() => window.scrollY)).toBe(scrollBefore);
  });
});

test.describe('a desktop screen', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('the clock to set is big, with its buttons beside it and ✓ on the screen', async ({
    page,
  }) => {
    await page.goto('/2/world/clock/analog');
    const dial = (await page.getByTestId('clock-dial').boundingBox())!;
    // The screen height less the rest of the game (432px at 800): big, and nothing to scroll.
    expect(dial.width).toBeGreaterThanOrEqual(420);
    const hour = (await page.getByTestId('clock-hour-control').boundingBox())!;
    expect(hour.x + hour.width).toBeLessThanOrEqual(dial.x + 1);
    // − then + in a row, as on a phone; child-sized buttons.
    for (const hand of ['hour', 'minute']) {
      const dec = (await page.getByTestId(`clock-${hand}-dec`).boundingBox())!;
      const inc = (await page.getByTestId(`clock-${hand}-inc`).boundingBox())!;
      expect(dec.x + dec.width).toBeLessThanOrEqual(inc.x);
      expect(Math.abs(dec.y - inc.y)).toBeLessThan(1);
      for (const box of [dec, inc])
        expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(48);
    }
    await expect(page.getByTestId('clock-confirm')).toBeInViewport({ ratio: 1 });
  });

  test('the speaker on the words is easy to see', async ({ page }) => {
    await page.goto('/2/world/clock/analog');
    const look = await page.locator('.prompt-speaker').evaluate((el) => ({
      opacity: Number(getComputedStyle(el).opacity),
      size: parseFloat(getComputedStyle(el).fontSize),
    }));
    expect(look.opacity).toBeGreaterThanOrEqual(0.85);
    expect(look.size).toBeGreaterThanOrEqual(24);
  });
});

test.describe('at night', () => {
  test.use({ storage: { ...clockStorage({}), 'hrave-uceni:theme': 'night' } });

  test('the rings of the handles show on the dark sky', async ({ page }) => {
    await page.goto('/2/world/clock/analog');
    await expect(page.locator('body')).toHaveClass(/night/);
    const opacity = await page
      .locator('.ring')
      .first()
      .evaluate((el) => Number(getComputedStyle(el).opacity));
    expect(opacity).toBeGreaterThanOrEqual(0.8);
  });
});

test.describe('the hour hand', () => {
  test('moves on with the minutes by default, like a real clock', async ({ page }) => {
    await page.goto('/2/world/clock/analog');
    const dial = page.getByTestId('clock-dial');
    await expect(dial).toHaveAttribute('data-follows', 'true');
    // 3:30: half way from 3 to 4.
    for (let i = 0; i < 3; i++) await page.getByTestId('clock-hour-inc').click();
    for (let i = 0; i < 6; i++) await page.getByTestId('clock-minute-inc').click();
    await expect(dial).toHaveAttribute('data-minutes', '30');
    expect(await handAngle(page, 'hour')).toBe(105);
  });

  test.describe('switched off', () => {
    test.use({ storage: clockStorage({ 'world:clock-hour-follows': 'false' }) });

    test('points exactly at the hour; pointing at a numeral gives that hour', async ({ page }) => {
      await page.goto('/2/world/clock/analog');
      const dial = page.getByTestId('clock-dial');
      await expect(dial).toHaveAttribute('data-follows', 'false');
      await dragHandle(page, 'minute', 270);
      await expect(dial).toHaveAttribute('data-minutes', '45');
      await dragHandle(page, 'hour', 90);
      await expect(dial).toHaveAttribute('data-hours', '3');
      // At :45 the hand of 3 stays on the 3, the handle too.
      expect(await handAngle(page, 'hour')).toBe(90);
      // Where the handle is drawn (its box), not only where the dial puts it.
      const at3 = await ringPoint(page, 'hour', 90);
      await expect
        .poll(async () => {
          const box = (await page.getByTestId('clock-hour-handle').boundingBox())!;
          const x = box.x + box.width / 2;
          const y = box.y + box.height / 2;
          return Math.hypot(x - at3.x, y - at3.y);
        })
        .toBeLessThan(2);
      // Where a following hand of 3:45 would be (112.5°), the nearest numeral is 4.
      await dragHandle(page, 'hour', 112.5);
      await expect(dial).toHaveAttribute('data-hours', '4');
      await dragHandle(page, 'hour', 30);
      await expect(dial).toHaveAttribute('data-hours', '1');
      expect(await handAngle(page, 'hour')).toBe(30);

      await playAll(page, async (t) => {
        await setDialByDragging(page, t, false);
        expect(await handAngle(page, 'hour')).toBe((t.hours % 12) * 30);
        await page.getByTestId('clock-confirm').click();
      });
    });

    test.describe('to-words', () => {
      test.use({
        storage: clockStorage({
          'world:clock-hour-follows': 'false',
          'world:clock-direction': 'to-words',
        }),
      });

      test('the clock shown points its hour hand at the hour too', async ({ page }) => {
        await page.goto('/2/world/clock/analog');
        await playAll(page, async (t) => {
          expect(await handAngle(page, 'hour')).toBe((t.hours % 12) * 30);
          expect(await handAngle(page, 'minute')).toBe(t.minutes * 6);
          await writeClockWords(page, t, false);
        });
      });
    });
  });

  test.describe('on, to-words', () => {
    test.use({ storage: clockStorage({ 'world:clock-direction': 'to-words' }) });

    test('the clock shown leans its hour hand with the minutes', async ({ page }) => {
      await page.goto('/2/world/clock/analog');
      await playAll(page, async (t) => {
        expect(await handAngle(page, 'hour')).toBe((t.hours % 12) * 30 + t.minutes * 0.5);
        await writeClockWords(page, t, false);
      });
    });
  });
});

test.describe('school forms', () => {
  const school = (settings: Record<string, string> = {}) =>
    clockStorage({ 'world:clock-wording': 'quarters', 'world:clock-count': '4', ...settings });

  test.describe('to-clock', () => {
    test.use({ storage: school() });

    test('digital: the words say čtvrt, půl, tři čtvrtě with the part of the day', async ({
      page,
    }) => {
      await page.goto('/2/world/clock/digital');
      await playAll(
        page,
        async (t) => {
          await expect(page.getByTestId('clock-prompt-text')).toHaveText(clockWords(t, true, true));
          await setDigitalClock(page, t);
        },
        { rounds: 4, expectTask: 'to-clock' },
      );
    });

    test('analog: the words say čtvrt, půl, tři čtvrtě, the clock is set as usual', async ({
      page,
    }) => {
      await page.goto('/2/world/clock/analog');
      await playAll(
        page,
        async (t) => {
          await expect(page.getByTestId('clock-prompt-text')).toHaveText(
            clockWords(t, false, true),
          );
          await setDialByButtons(page, t);
          await page.getByTestId('clock-confirm').click();
        },
        { rounds: 4, expectTask: 'to-clock' },
      );
    });
  });

  test.describe('to-words', () => {
    test.use({ storage: school({ 'world:clock-direction': 'to-words' }) });

    test('digital: pick the form, type the hour said, pick the part of the day', async ({
      page,
    }) => {
      await page.goto('/2/world/clock/digital');
      await playAll(
        page,
        async (t) => {
          expect(t.school).toBe(true);
          // Four forms, one hour field, no minutes.
          await expect(page.getByTestId('clock-forms').getByRole('button')).toHaveText([
            'celá',
            'čtvrt na',
            'půl',
            'tři čtvrtě na',
          ]);
          await expect(page.getByTestId('clock-words-minutes')).toHaveCount(0);
          await writeClockWords(page, t, true);
        },
        { rounds: 4, expectTask: 'to-words' },
      );
    });

    test('analog: the sentence follows the form; a wrong form and hour are marked, never told', async ({
      page,
    }) => {
      await page.goto('/2/world/clock/analog');
      const t = await clockTask(page);
      expect(t.school).toBe(true);
      const form = SCHOOL_FORMS[t.minutes];
      const said = schoolHour(t);
      const confirm = page.getByTestId('numpad-confirm');
      // ✓ waits for a form.
      await pressDigits(page, String(said));
      await expect(confirm).toBeDisabled();
      // Keys C, T, P, H choose a form; the words before the field follow it.
      await page.keyboard.press('p');
      await expect(page.getByTestId('clock-form-half')).toHaveAttribute('aria-pressed', 'true');
      await expect(page.getByTestId('clock-form-words')).toHaveText('půl');
      await page.keyboard.press('H');
      await expect(page.getByTestId('clock-form-words')).toHaveText('tři čtvrtě na');
      await page.keyboard.press('c');
      await expect(page.getByTestId('clock-form-words')).toHaveCount(0);
      await expect(page.getByTestId('clock-words-hours-noun')).toBeVisible();
      await page.keyboard.press('t');
      await expect(page.getByTestId('clock-form-words')).toHaveText('čtvrt na');

      // A wrong form and a wrong hour: both red, the child's answer stays.
      const wrongForm = form.id === 'half' ? 'quarter' : 'half';
      const wrongHour = said === 12 ? 11 : said + 1;
      await page.getByTestId(`clock-form-${wrongForm}`).click();
      await page.getByTestId('clock-words-hours').click();
      await pressDigits(page, String(wrongHour));
      await confirm.click();
      const feedback = page.getByTestId('clock-feedback');
      await expect(feedback).toHaveText('✗ Zkus to znovu');
      await expect(page.getByTestId('clock-forms')).toHaveAttribute('data-wrong', 'true');
      await expect(page.getByTestId('clock-words-hours')).toHaveAttribute('data-wrong', 'true');
      await expect(page.getByTestId(`clock-form-${wrongForm}`)).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      await expect(page.getByTestId('clock-words-hours')).toHaveText(String(wrongHour));
      // Past the pause after the answer: nothing changes by itself.
      await skipPause(page);
      await expect(page.getByTestId(`clock-form-${form.id}`)).toHaveAttribute(
        'aria-pressed',
        'false',
      );
      // The right form by its key: its mark goes, the hour stays red until changed.
      await page.keyboard.press(form.key);
      await expect(page.getByTestId('clock-forms')).toHaveAttribute('data-wrong', 'false');
      await expect(page.getByTestId('clock-words-hours')).toHaveAttribute('data-wrong', 'true');
      await confirm.click();
      await expect(feedback).toHaveText('✗ Zkus to znovu');
      await expect(page.getByTestId('clock-forms')).toHaveAttribute('data-wrong', 'false');
      // The hours are selected after the mistake: the next digits replace them.
      await pressDigits(page, String(said));
      await expect(page.getByTestId('clock-words-hours')).toHaveAttribute('data-wrong', 'false');
      await confirm.click();
      await expect(feedback).toHaveText('✓ Správně!');
    });
  });

  test.describe('5 minutes', () => {
    test.use({
      storage: school({
        'world:clock-direction': 'mixed',
        'world:clock-precision': '5',
        'world:clock-count': '16',
      }),
    });

    // A fixed random source: the draw has quarters and other times, both tasks.
    test.beforeEach(async ({ page }) => {
      await page.addInitScript(() => {
        let a = 7;
        Math.random = () => {
          a = (a + 0x6d2b79f5) >>> 0;
          let t = a;
          t = Math.imul(t ^ (t >>> 15), t | 1);
          t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
          return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
      });
    });

    test('a quarter in its school form, any other time in hours and minutes', async ({ page }) => {
      // 16 rounds.
      test.slow();
      await page.goto('/2/world/clock/digital');
      const seen = await playAll(
        page,
        async (t) => {
          const quarter = t.minutes % 15 === 0;
          if (t.task === 'to-clock') {
            await expect(page.getByTestId('clock-prompt-text')).toHaveText(
              clockWords(t, true, true),
            );
            return setDigitalClock(page, t);
          }
          expect(t.school).toBe(quarter);
          await expect(page.getByTestId('clock-forms')).toHaveCount(quarter ? 1 : 0);
          await expect(page.getByTestId('clock-words-minutes')).toHaveCount(quarter ? 0 : 1);
          await writeClockWords(page, t, true);
        },
        { rounds: 16 },
      );
      const kinds = new Set(seen.map((t) => `${t.task} ${t.minutes % 15 === 0}`));
      expect(kinds).toEqual(
        new Set(['to-clock true', 'to-clock false', 'to-words true', 'to-words false']),
      );
    });
  });
});
