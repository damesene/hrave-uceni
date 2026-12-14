import { fakeApi, LOGGED_IN, PROGRESS } from '../accounts-fake';
import { expect, test } from '../fixtures';
import { answerQuiz, clockTask, expectRound, skipPause, writeClockWords } from '../play';

/**
 * "Procvičit, co mi nejde" (docs/plans/accounts.md, A13, F4) against the fake
 * API: chosen in the browser from the progress loaded at the start, played as
 * a known game, one results batch at its end and nothing else.
 */

test.use({ allowedErrors: ['/api/'] });

/** Wednesday 9 December 2026, noon (local time). */
const NOON = new Date(2026, 11, 9, 12);
const at = (month: number, day: number) => new Date(2026, month - 1, day, 10).toISOString();
const item = (l: number, t = at(12, 8)) => ({ l, r: 2, w: 2, t });

const STORED = {
  ...PROGRESS,
  items: {
    // English: pen is hard, bag known but not seen for weeks (due again), pencil learning, book known.
    'en:pen:cs-en': item(1),
    'en:bag:en-cs': item(4, at(11, 1)),
    'en:pencil:cs-en': item(2),
    'en:book:cs-en': item(4),
    // Math: one hard fact, one learning, one known.
    'math:3+4': item(1),
    'math:7-2': item(2),
    'math:9-5': item(4),
  },
  best: {
    '1': {
      'english:quiz:unit1': {
        correct: 7,
        total: 10,
        mode: 'score',
        stars: 2,
        at: at(12, 8),
      },
    },
  },
};

const results = (api: { calls(): string[] }) =>
  api.calls().filter((c) => c === 'POST /api/results').length;

interface SentGame {
  game: string;
  variant?: string;
  finished: boolean;
  result: object;
  answers: { item: string; right: boolean }[];
}

test.describe('logged out', () => {
  test('there is no practice: its pages go to the grade, nothing is asked', async ({ page }) => {
    const api = await fakeApi(page);
    await page.goto('/1/math/practice');
    await expect(page).toHaveURL('/1');
    await page.goto('/1/english/practice');
    await expect(page).toHaveURL('/1');
    await expect(page.getByTestId('subject-english')).toBeVisible();
    expect(api.calls()).toEqual([]);
  });
});

test.describe('logged in', () => {
  test.use({ storage: LOGGED_IN });
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: NOON });
  });

  test('the tile: what waits as a badge, the subject with the most', async ({ page }) => {
    const api = await fakeApi(page, {}, STORED);
    await page.goto('/1/me');
    const tile = page.getByTestId('me-tile-practice');
    await expect(tile).toContainText('Procvičit');
    // 2 words and 1 fact wait: the badge counts them all, the tile leads to the words.
    await expect(tile).toHaveAttribute('data-count', '3');
    await expect(tile.locator('.badge')).toHaveText('3');
    await expect(tile).toHaveAttribute('data-subject', 'english');
    await expect(tile).toHaveAttribute('href', '/1/english/practice');
    // Never a zero, never a tone of failure.
    await expect(tile).not.toContainText(/\b0\b/);
    await expect(page.getByTestId('me')).not.toContainText(/neumíš|chyb|prohrál/i);
    expect(api.calls()).toEqual(['GET /api/progress']);
  });

  test('a math round by keyboard: the facts waiting, one batch at its end', async ({ page }) => {
    const api = await fakeApi(page, {}, STORED);
    await page.goto('/1/me');
    // The tile leads to the words (most waiting); the facts' round from a link in the app.
    await page.evaluate(() => {
      const a = document.createElement('a');
      a.href = '/1/math/practice';
      a.textContent = 'math';
      a.dataset.testid = 'jump';
      document.body.append(a);
    });
    await page.getByTestId('jump').click();
    await expect(page).toHaveURL('/1/math/practice');
    await expect(page.getByTestId('header-subtitle')).toHaveText('1. třída · 🎯 Procvičování');
    await expect(page.getByTestId('header-back')).toHaveAttribute('href', '/1/me');
    // A game: the plain sky (no motif), the timer in the header.
    await expect(page.getByTestId('subject-motif')).toHaveCount(0);
    await expect(page.getByTestId('header-timer')).toBeVisible();

    const seen: string[] = [];
    for (let round = 1; round <= 3; round++) {
      await expectRound(page, round, 3);
      const problem = page.getByTestId('problems-problem');
      const [a, op, b] = await Promise.all(
        ['data-a', 'data-op', 'data-b'].map((n) => problem.getAttribute(n)),
      );
      seen.push(`math:${a}${op === 'add' ? '+' : '-'}${b}`);
      const answer = op === 'add' ? Number(a) + Number(b) : Number(a) - Number(b);
      // The hard fact first goes wrong once, then right (only the first try counts).
      if (seen.at(-1) === 'math:3+4') {
        await page.keyboard.type(String(answer + 1));
        await page.keyboard.press('Enter');
        await expect(page.getByTestId('problems-status')).toContainText('Zkus to znovu');
        await page.keyboard.press('Backspace');
        await page.keyboard.press('Backspace');
      }
      await page.keyboard.type(String(answer));
      await page.keyboard.press('Enter');
      await expect(page.getByTestId('problems-status')).toContainText('Správně');
      await skipPause(page);
    }
    // A round starts with an easier fact.
    expect(seen[0]).not.toBe('math:3+4');
    expect(seen.sort()).toEqual(['math:3+4', 'math:7-2', 'math:9-5']);

    await expect(page.getByTestId('done-screen')).toBeVisible();
    await expect(page.getByTestId('done-score')).toHaveText('2 / 3');
    // 7 − 2 went from learning to more learning; 9 − 5 stays known; 3 + 4 was missed first.
    await expect(page.getByTestId('practice-better')).toContainText('Lepší v 1 věci 🌟');
    await expect(page.getByTestId('practice-better-item')).toHaveText(['7 − 2']);
    // 3 + 4 still waits: another round is offered.
    await expect(page.getByTestId('done-restart')).toHaveText('🎯 Procvičit další');

    await expect.poll(() => results(api)).toBe(1);
    const sent = api.requests.find((r) => r.url().endsWith('/api/results'))!;
    const games = (sent.postDataJSON() as { games: SentGame[] }).games;
    expect(games).toHaveLength(1);
    expect(games[0]).toMatchObject({
      game: 'math:problems',
      variant: 'practice',
      finished: true,
      result: { correct: 2, total: 3, mode: 'score' },
    });
    expect(Object.fromEntries(games[0].answers.map((x) => [x.item, x.right]))).toEqual({
      'math:3+4': false,
      'math:7-2': true,
      'math:9-5': true,
    });

    await page.getByTestId('done-home').click();
    await expect(page).toHaveURL('/1/me');
    await expect(page.getByTestId('me-tile-practice')).toHaveAttribute('data-count', '3');
    expect(api.calls()).toEqual(['GET /api/progress', 'POST /api/results']);
  });

  test(
    'an English round by touch: each word its way round; stars on the cards stay',
    { tag: '@touch' },
    async ({ page }) => {
      const api = await fakeApi(page, {}, STORED);
      await page.goto('/1/me');
      await page.getByTestId('me-tile-practice').click();
      await expect(page).toHaveURL('/1/english/practice');
      const question = page.getByTestId('quiz-question');
      const asked: Record<string, string> = {};
      for (let i = 1; i <= 4; i++) {
        await expectRound(page, i, 4);
        const id = (await question.getAttribute('data-word'))!;
        const czechShown = (await question.textContent())!.includes('anglicky');
        asked[id] = czechShown ? 'cs-en' : 'en-cs';
        await answerQuiz(page, 1, { from: i, total: 4 });
      }
      // The words waiting and one of each other tier, each in the direction it waits in.
      expect(asked).toEqual({ pen: 'cs-en', bag: 'en-cs', pencil: 'cs-en', book: 'cs-en' });

      await expect(page.getByTestId('done-screen')).toBeVisible();
      await expect(page.getByTestId('done-score')).toHaveText('4 / 4');
      await expect(page.getByTestId('practice-better')).toContainText('Lepší ve 3 věcech 🌟');
      await expect(page.getByTestId('practice-better-item')).toHaveCount(3);
      await expect(page.getByTestId('practice-better')).toContainText('propiska → pen');
      // Nothing waits any more: no other round.
      await expect(page.getByTestId('done-restart')).toHaveCount(0);

      await expect.poll(() => results(api)).toBe(1);
      const sent = api.requests.find((r) => r.url().endsWith('/api/results'))!;
      const [game] = (sent.postDataJSON() as { games: SentGame[] }).games;
      expect(game).toMatchObject({ game: 'english:quiz', variant: 'practice', finished: true });
      expect(game.answers.map((x) => x.item).sort()).toEqual([
        'en:bag:en-cs',
        'en:book:cs-en',
        'en:pen:cs-en',
        'en:pencil:cs-en',
      ]);

      await page.getByTestId('done-home').click();
      await expect(page).toHaveURL('/1/me');
      // No English word waits any more; the math fact still does.
      const tile = page.getByTestId('me-tile-practice');
      await expect(tile).toHaveAttribute('data-count', '1');
      await expect(tile).toHaveAttribute('href', '/1/math/practice');
      // The practice game counts as practice: the unit's quiz card keeps its stars.
      await page.goto('/1/english/unit1');
      await expect(page.getByTestId('menu-quiz-stars')).toHaveAttribute('data-stars', '2');
      expect(results(api)).toBe(1);
    },
  );

  test('nothing waiting: no badge and no way in; the page goes back', async ({ page }) => {
    const fine = { ...STORED, items: { 'en:pen:cs-en': item(2), 'math:9-5': item(4) } };
    await fakeApi(page, {}, fine);
    await page.goto('/1/me');
    const tile = page.getByTestId('me-tile-practice');
    await expect(tile).toHaveAttribute('data-count', '0');
    await expect(tile).not.toHaveAttribute('href');
    await expect(tile.locator('.badge')).toHaveCount(0);
    await expect(page.getByTestId('me-suggest')).not.toHaveAttribute('data-kind', 'practice');
    await page.goto('/1/math/practice');
    await expect(page).toHaveURL('/1/me');
  });

  test('before any game: no badge and no way in', async ({ page }) => {
    await fakeApi(page);
    await page.goto('/1/me');
    const tile = page.getByTestId('me-tile-practice');
    await expect(tile).toHaveAttribute('data-count', '0');
    await expect(tile).not.toHaveAttribute('href');
  });

  test.describe('in grade 2', () => {
    test('the same progress: only what grade 2 has waits (a fact anywhere, words of its own)', async ({
      page,
    }) => {
      await fakeApi(page, {}, STORED);
      await page.goto('/2/me');
      const tile = page.getByTestId('me-tile-practice');
      await expect(tile).toHaveAttribute('data-count', '1');
      await expect(tile).toHaveAttribute('data-subject', 'math');
      await page.goto('/2/english/practice');
      await expect(page).toHaveURL('/2/me');
    });

    test('a clock round: the kinds of task waiting, each with its own clock', async ({ page }) => {
      const api = await fakeApi(
        page,
        {},
        {
          ...PROGRESS,
          items: {
            'clock:digital:to-words:half': item(1),
            'clock:analog:to-words:hour': item(2),
          },
        },
      );
      await page.goto('/2/me');
      await expect(page.getByTestId('me-tile-practice')).toHaveAttribute('data-count', '1');
      await page.getByTestId('me-tile-practice').click();
      await expect(page).toHaveURL('/2/world/practice');
      const kinds: string[] = [];
      for (let i = 1; i <= 2; i++) {
        await expectRound(page, i, 2);
        const t = await clockTask(page);
        const digital = (await page.getByTestId('clock-dial').count()) === 0;
        kinds.push(`${digital ? 'digital' : 'analog'}:${t.minutes}`);
        await writeClockWords(page, t, digital);
        await expect(page.getByTestId('clock-feedback')).toContainText('Správně');
        await skipPause(page);
      }
      expect(kinds).toEqual(['analog:0', 'digital:30']);
      await expect(page.getByTestId('practice-better')).toContainText('Lepší ve 2 věcech 🌟');
      await expect(page.getByTestId('practice-better')).toContainText(
        'Digitální hodiny: přečíst půl',
      );
      await expect.poll(() => results(api)).toBe(1);
    });
  });
});
