import type { Page } from '@playwright/test';
import { effectLog, expect, gradeStorage, MINIMAL_SETTINGS, synthLog, test } from './fixtures';
import {
  centre,
  clockWords,
  dayPartOf,
  DIAL_HALF,
  clockTask,
  dragHandle,
  pressDigits,
  ringPoint,
  setDialByButtons,
  setDialByDragging,
  setDigitalClock,
  twelve,
  writeClockWords,
  type ClockTask,
} from './play';

/** Prvouka, "Kolik je hodin?" (docs/plans/clock.md): grade 2 only. */

const clockStorage = (settings: Record<string, string>) => ({
  ...MINIMAL_SETTINGS,
  'hrave-uceni:grade': '2',
  ...gradeStorage('2', { 'world:clock-count': '3', ...settings }),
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
    await expect(page.getByTestId('game-round')).toHaveText(`${i} / ${rounds}`);
    const t = await clockTask(page);
    if (expectTask) expect(t.task).toBe(expectTask);
    seen.push(t);
    await answer(t);
    await expect(page.getByTestId('clock-feedback')).toHaveText('✓ Správně!');
  }
  await expect(page.getByTestId('done-score')).toHaveText(`${rounds} / ${rounds}`);
  return seen;
}

test('the Prvouka menu leads to the clock and its two faces', async ({ page }) => {
  await page.goto('/2');
  await page.getByTestId('subject-world').click();
  await expect(page).toHaveURL('/2/world');
  await expect(page.getByTestId('header-title')).toContainText('Prvouka');
  await page.getByTestId('menu-clock').click();
  await expect(page).toHaveURL('/2/world/clock');
  await page.getByTestId('menu-digital').click();
  await expect(page).toHaveURL('/2/world/clock/digital');
  await page.getByTestId('header-back').click();
  await page.getByTestId('menu-analog').click();
  await expect(page).toHaveURL('/2/world/clock/analog');
});

test('to-clock, digital: set every time with the keypad; effects and the timer', async ({
  page,
}) => {
  // The page's clock is under the test's control: the timer is checked without waiting.
  await page.clock.install();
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
});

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
  await page.waitForTimeout(1500);
  await expect(digital).toHaveAttribute(
    'data-time',
    `${wrongHour}:${String(first.minutes).padStart(2, '0')}`,
  );
  await expect(page.getByTestId('clock-game')).not.toContainText(right);
  // The hours are selected: the next digits replace them; the mark and the message go.
  await expect(page.getByTestId('clock-digital-hours')).toHaveAttribute('aria-pressed', 'true');
  await pressDigits(page, String(first.hours));
  await expect(page.getByTestId('clock-digital-hours')).toHaveAttribute('data-wrong', 'false');
  await expect(feedback).toHaveCount(0);
  await expect(page.getByTestId('game-round')).toHaveText('1 / 3');
  if ((await page.getByTestId('clock-digital-hours').getAttribute('aria-pressed')) === 'true')
    await page.getByTestId('numpad-confirm').click();
  await page.getByTestId('numpad-confirm').click();
  await expect(feedback).toHaveText('✓ Správně!');
  // Rounds 2 and 3, a one-digit hour typed with a leading zero.
  for (let i = 2; i <= 3; i++) {
    await expect(page.getByTestId('game-round')).toHaveText(`${i} / 3`);
    const t = await clockTask(page);
    await setDigitalClock(page, t, String(t.hours).padStart(2, '0'));
    await expect(feedback).toHaveText('✓ Správně!');
  }
  // Only first tries score.
  await expect(page.getByTestId('done-score')).toHaveText('2 / 3');
  await expect
    .poll(() => effectLog(page))
    .toEqual(['wrong', 'correct', 'correct', 'correct', 'finish']);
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
  await expect(page.getByTestId('clock-hint')).toHaveText('Zmáčkni ✓ nebo klepni na minuty');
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

test('to-clock, analog: set every time by dragging the handles', async ({ page }) => {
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
  const from = await centre(page, 'clock-hour-handle');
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
});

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
  // The hands stay where the child left them; only the hour is marked, without the answer.
  await expect(dial).toHaveAttribute('data-hours', childHour);
  await expect(dial).toHaveAttribute('data-minutes', String(t.minutes));
  await expect(page.getByTestId('clock-hour-handle')).toHaveAttribute('data-wrong', 'true');
  await expect(page.getByTestId('clock-minute-handle')).toHaveAttribute('data-wrong', 'false');
  await expect(page.getByTestId('clock-hour-control')).toContainText('✗');
  await expect(page.getByTestId('clock-minute-control')).not.toContainText('✗');
  // The settable dial keeps its size and its handles all round.
  expect((await dial.boundingBox())!.width).toBeCloseTo(before.width, 0);
  await page.waitForTimeout(1500);
  await expect(dial).toHaveAttribute('data-hours', childHour);
  // The child corrects the hour: its mark goes.
  await page.getByTestId('clock-hour-dec').click();
  await expect(page.getByTestId('clock-hour-handle')).toHaveAttribute('data-wrong', 'false');
  await expect(page.getByTestId('clock-feedback')).toHaveCount(0);
  await page.getByTestId('clock-confirm').click();
  await expect(page.getByTestId('clock-feedback')).toHaveText('✓ Správně!');
  expect((await dial.boundingBox())!.width).toBeCloseTo(before.width, 0);
  await expect(page.getByTestId('clock-hour-handle')).toBeAttached();
});

test('nothing jumps when a round is answered: the clock and the buttons keep their place', async ({
  page,
}) => {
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
});

test.describe('to-words', () => {
  test.use({ storage: clockStorage({ 'world:clock-direction': 'to-words' }) });

  test('digital: write every time, with the part of the day', async ({ page }) => {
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
  });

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

  test('analog: write every time; the words follow the numbers', async ({ page }) => {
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
  });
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

test('settings are kept and used by the game', async ({ page }) => {
  await page.goto('/2/world/clock');
  await page.getByTestId('settings-toggle').click();
  await page.getByTestId('setting-world-clock-direction-to-words').click();
  await page.getByTestId('setting-world-clock-precision-30').click();
  await expect(page.getByText('Celé hodiny a půlhodiny')).toBeVisible();
  await page.getByTestId('setting-world-clock-count-inc').click();
  await page.reload();
  await page.getByTestId('settings-toggle').click();
  await expect(page.getByTestId('setting-world-clock-direction-to-words')).toHaveClass(/active/);
  await expect(page.getByTestId('setting-world-clock-precision-30')).toHaveClass(/active/);
  await expect(page.getByTestId('setting-world-clock-count-value')).toHaveValue('4');
  expect(
    await page.evaluate(() => localStorage.getItem('hrave-uceni:grade-2:world:clock-direction')),
  ).toBe('to-words');

  await page.getByTestId('menu-analog').click();
  await expect(page.getByTestId('game-round')).toHaveText('1 / 4');
  await playAll(
    page,
    async (t) => {
      expect([0, 30]).toContain(t.minutes);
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
});

test.describe('a 360px phone', () => {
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
    for (const id of ['setting-world-clock-direction-mixed', 'setting-world-clock-precision-5']) {
      const box = (await page.getByTestId(id).boundingBox())!;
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
      const from = await centre(page, `clock-${hand}-handle`);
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
    expect(dial.width).toBeGreaterThanOrEqual(440);
    const hour = (await page.getByTestId('clock-hour-control').boundingBox())!;
    expect(hour.x + hour.width).toBeLessThanOrEqual(dial.x + 1);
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
