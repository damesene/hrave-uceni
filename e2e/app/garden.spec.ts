import type { Page } from '@playwright/test';
import { fakeApi, LOGGED_IN, PROGRESS } from '../accounts-fake';
import { expect, test } from '../fixtures';
import { answerQuiz, expectRound, skipPause } from '../play';

/**
 * The garden, the feeder and the friends' wishes (docs/plans/accounts.md, F6b)
 * against the fake API: watering is a short practice round (one results batch
 * at its end), games bring rain and weeds, a weed is one question, food in
 * the feeder brings its visitor with the next game, a wish needs 5 games and
 * 2 days. Purchases use the demo wallet: no request of their own.
 */

test.use({ allowedErrors: ['/api/'] });

/** Wednesday 9 December 2026, noon (local time). */
const NOON = new Date(2026, 11, 9, 12);
const at = (month: number, day: number) => new Date(2026, month - 1, day, 10).toISOString();
const item = (l: number, t = at(12, 8)) => ({ l, r: 2, w: 2, t });
const game = (id: string, day = 8) => ({ id, g: 'english:quiz', at: at(12, day), n: 3 });

const STORED = {
  ...PROGRESS,
  items: {
    'en:pen:cs-en': item(1),
    'en:bag:en-cs': item(4, at(11, 1)),
    'en:pencil:cs-en': item(2),
    'en:book:cs-en': item(4),
    'en:chair:cs-en': item(2),
    'en:desk:cs-en': item(1),
    'math:3+4': item(1),
    'math:7-2': item(2),
    'math:9-5': item(4),
    'math:6+2': item(1),
    'math:8-3': item(3),
    'math:5+5': item(2),
  },
  best: {},
  recent: [] as object[],
};

const GARDEN = 'hrave-uceni:grade-1:garden';
const FEEDER = 'hrave-uceni:feeder';
const WISHES = 'hrave-uceni:wishes';

/** A garden already opened once (so the games listed are counted from here). */
function garden(over: object = {}): Record<string, string> {
  return {
    [GARDEN]: JSON.stringify({
      version: 1,
      plots: [null, null, null, null, null, null],
      water: 0,
      games: 0,
      seen: [],
      weeds: [],
      nextWeed: 1,
      basket: {},
      ...over,
    }),
  };
}
const daisy = { seed: 'daisy', growth: 0, fruit: 0, cared: false };

const results = (api: { calls(): string[] }) =>
  api.calls().filter((c) => c === 'POST /api/results').length;

interface SentGame {
  game: string;
  variant?: string;
  finished: boolean;
  answers: { item: string; right: boolean }[];
}
const sentGames = (api: Awaited<ReturnType<typeof fakeApi>>): SentGame[] =>
  api.requests
    .filter((r) => r.url().endsWith('/api/results'))
    .flatMap((r) => (r.postDataJSON() as { games: SentGame[] }).games);

/** Answers the Příklady problem shown (right, or first a wrong try). */
async function solve(page: Page, { wrongFirst = false } = {}) {
  const problem = page.getByTestId('problems-problem');
  const [a, op, b] = await Promise.all(
    ['data-a', 'data-op', 'data-b'].map((n) => problem.getAttribute(n)),
  );
  const answer = op === 'add' ? Number(a) + Number(b) : Number(a) - Number(b);
  if (wrongFirst) {
    await page.keyboard.type(String(answer + 1));
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('problems-status')).toContainText('Zkus to znovu');
    for (let i = 0; i < 3; i++) await page.keyboard.press('Backspace');
  }
  await page.keyboard.type(String(answer));
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('problems-status')).toContainText('Správně');
  await skipPause(page);
}

test.describe('logged out', () => {
  test('no garden or feeder: their pages go to the grade, nothing is asked', async ({ page }) => {
    const api = await fakeApi(page);
    for (const url of ['/1/me/garden', '/1/me/feeder', '/1/math/garden', '/1/english/garden']) {
      await page.goto(url);
      await expect(page).toHaveURL('/1');
    }
    expect(api.calls()).toEqual([]);
  });
});

test.describe('logged in', () => {
  test.use({ storage: LOGGED_IN });
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: NOON });
  });

  test('just looking asks nothing: only the app start', async ({ page }) => {
    const api = await fakeApi(page, {}, STORED);
    await page.goto('/1/me/garden');
    await expect(page.getByTestId('garden-plots')).toHaveAttribute('data-count', '6');
    await page.getByTestId('garden-plot-0').click();
    await expect(page.getByTestId('garden-dialog')).toBeVisible();
    await page.getByTestId('garden-cancel').click();
    await page.getByTestId('garden-feeder').click();
    await expect(page).toHaveURL('/1/me/feeder');
    await expect(page.getByTestId('feeder-guest')).toHaveText('Dnes tu zatím nikdo není');
    await page.getByTestId('feeder-album').click();
    await expect(page.getByTestId('album-page')).toHaveAttribute('data-page', 'nest-visits');
    await expect(page.getByTestId('album-page-count')).toHaveText('7 nálepek');
    await page.goto('/1/me/album');
    await expect(page.getByTestId('album-nest')).toBeVisible();
    await page.goto('/1/me/nest');
    await expect(page.getByTestId('nest-garden')).toHaveAttribute('href', '/1/me/garden');
    expect(api.calls().filter((c) => c !== 'GET /api/progress/1')).toEqual([]);
  });

  test('sow, then water by keyboard: a math round of 5, one batch, the flower blooms', async ({
    page,
  }) => {
    const api = await fakeApi(page, {}, STORED);
    await page.goto('/1/me/garden');
    await expect(page.getByTestId('garden-balance')).toHaveText('🌰 100');
    // Sowing: pick a seed, confirm with its price.
    await page.getByTestId('garden-plot-0').click();
    await page.getByTestId('garden-pick-daisy').click();
    await expect(page.getByTestId('garden-dialog').getByRole('heading')).toHaveText(
      'Zasadit sedmikrásku za 2 🌰?',
    );
    await page.getByTestId('garden-yes').click();
    await expect(page.getByTestId('garden-balance')).toHaveText('🌰 98');
    await expect(page.getByTestId('garden-plot-0')).toHaveAttribute('data-stage', 'seed');
    // A seed locked by learning says what unlocks it.
    await page.getByTestId('garden-plot-1').click();
    await expect(page.getByTestId('garden-seed-cherry')).toHaveAttribute('data-state', 'locked');
    await expect(page.getByTestId('garden-seed-cherry')).toContainText('Odemkne se');
    await page.getByTestId('garden-cancel').click();

    await page.getByTestId('garden-water-math').click();
    await expect(page).toHaveURL('/1/math/garden');
    await expect(page.getByTestId('header-subtitle')).toHaveText('1. třída · 🌻 Zahrádka');
    await expect(page.getByTestId('header-back')).toHaveAttribute('href', '/1/me/garden');
    for (let round = 1; round <= 5; round++) {
      await expectRound(page, round, 5);
      await solve(page, { wrongFirst: round === 2 });
    }
    await expect(page.getByTestId('garden-done-title')).toHaveText('Zalito! 💧');
    await expect.poll(() => results(api)).toBe(1);
    const [sent] = sentGames(api);
    expect(sent).toMatchObject({ game: 'math:problems', variant: 'garden', finished: true });
    expect(sent.answers).toHaveLength(5);
    expect(sent.answers.filter((a) => !a.right)).toHaveLength(1);

    await page.getByTestId('garden-done-back').click();
    await expect(page).toHaveURL('/1/me/garden');
    await expect(page.getByTestId('garden-plot-0')).toHaveAttribute('data-stage', 'grown');
    await expect(page.getByTestId('garden-water')).toHaveAttribute('data-water', '0');
    // The round was the garden's own: no rain for it.
    await expect(page.getByTestId('garden-message')).toHaveCount(0);
    expect(results(api)).toBe(1);
    expect(api.calls()).toEqual(['GET /api/progress/1', 'POST /api/results']);
  });

  test.describe('a planted garden', () => {
    test.use({
      storage: { ...LOGGED_IN, ...garden({ plots: [daisy, null, null, null, null, null] }) },
    });

    test('water by touch: an English round of 5 words', { tag: '@touch' }, async ({ page }) => {
      const api = await fakeApi(page, {}, STORED);
      await page.goto('/1/me/garden');
      await page.getByTestId('garden-water-english').click();
      await expect(page).toHaveURL('/1/english/garden');
      await answerQuiz(page, 5, { wrong: [3] });
      await expect(page.getByTestId('garden-done-title')).toHaveText('Zalito! 💧');
      await expect.poll(() => results(api)).toBe(1);
      const [sent] = sentGames(api);
      expect(sent).toMatchObject({ game: 'english:quiz', variant: 'garden', finished: true });
      expect(sent.answers).toHaveLength(5);
      await page.getByTestId('garden-done-back').click();
      await expect(page.getByTestId('garden-plot-0')).toHaveAttribute('data-stage', 'grown');
      expect(results(api)).toBe(1);
    });

    test('rain and weeds come with games played, never by time', async ({ page }) => {
      const played = { ...STORED, recent: [game('a'), game('b'), game('c'), game('d')] };
      await fakeApi(page, {}, played);
      await page.goto('/1/me/garden');
      await expect(page.getByTestId('garden-message')).toHaveText(
        'Od minule 4× zapršelo 🌧️, vyrostl plevel 🌿',
      );
      // 4 games: two steps of rain, the flower blooms; the 4th brings a weed on a known fact.
      await expect(page.getByTestId('garden-plot-0')).toHaveAttribute('data-stage', 'grown');
      await expect(page.getByTestId('garden-weeds').getByRole('link')).toHaveCount(1);
      // A day later and nothing played: nothing changes.
      await page.clock.setSystemTime(new Date(2026, 11, 10, 12));
      await page.reload();
      await expect(page.getByTestId('garden-message')).toHaveCount(0);
      await expect(page.getByTestId('garden-weeds').getByRole('link')).toHaveCount(1);
    });
  });

  test.describe('weeds', () => {
    test.use({
      storage: {
        ...LOGGED_IN,
        ...garden({
          weeds: [
            { id: 'w1', item: 'math:9-5' },
            { id: 'w2', item: 'math:7-2' },
          ],
          nextWeed: 3,
        }),
      },
    });

    test('right pulls a weed, wrong leaves it: "Zkusíme to příště"', async ({ page }) => {
      const api = await fakeApi(page, {}, STORED);
      await page.goto('/1/me/garden');
      await page.getByTestId('garden-weed-w1').click();
      await expect(page).toHaveURL('/1/math/garden?weed=w1');
      await expectRound(page, 1, 1);
      await expect(page.getByTestId('problems-problem')).toHaveAttribute('data-a', '9');
      await solve(page);
      await expect(page.getByTestId('garden-done-title')).toHaveText('Plevel je pryč! 🌿');
      await page.getByTestId('garden-done-back').click();
      await expect(page.getByTestId('garden-weed-w1')).toHaveCount(0);

      await page.getByTestId('garden-weed-w2').click();
      await solve(page, { wrongFirst: true });
      await expect(page.getByTestId('garden-done-title')).toHaveText('Zkusíme to příště 🌱');
      await expect(page.getByTestId('garden-done')).not.toContainText(/neumíš|chyb|prohrál/i);
      await page.getByTestId('garden-done-back').click();
      await expect(page.getByTestId('garden-weed-w2')).toBeVisible();
      // The first answer went at once; the second rides with the next batch.
      expect(results(api)).toBe(1);
      expect(sentGames(api)[0]).toMatchObject({
        game: 'math:problems',
        variant: 'garden',
        answers: [{ item: 'math:9-5', right: true }],
      });
      // A weed gone or never there leads back to the garden.
      await page.goto('/1/math/garden?weed=w1');
      await expect(page).toHaveURL('/1/me/garden');
    });
  });

  test('food in the feeder brings its visitor with the next game; a sticker', async ({ page }) => {
    const api = await fakeApi(page, {}, STORED);
    await page.goto('/1/me/feeder');
    await expect(page.getByTestId('feeder-food-apple')).toContainText('Ježek');
    await page.getByTestId('feeder-buy-apple').click();
    await expect(page.getByTestId('feeder-confirm').getByRole('heading')).toHaveText(
      'Dát do krmítka jablíčko za 2 🌰?',
    );
    await page.getByTestId('feeder-yes').click();
    await expect(page.getByTestId('feeder-balance')).toHaveText('🌰 98');
    await expect(page.getByTestId('feeder-food')).toHaveAttribute('data-food', 'apple');
    await expect(page.getByTestId('feeder-food-seeds')).toHaveAttribute('data-state', 'full');
    // Looking again: nobody comes without a game.
    await page.reload();
    await expect(page.getByTestId('feeder-guest')).toHaveAttribute('data-guest', '');

    await page.goto('/1/english/unit1/quiz');
    await answerQuiz(page, 3);
    await expect(page).toHaveURL(/\/1\/english\/unit1\/results/);
    await page.goto('/1/me/feeder');
    await expect(page.getByTestId('feeder-guest')).toHaveText('Dnes je u hnízda: Ježek 🦔');
    await expect(page.getByTestId('feeder-message')).toHaveText(
      'Přiťapal ježek! Nová nálepka v albu 📒',
    );
    await expect(page.getByTestId('feeder-food')).toHaveAttribute('data-food', '');
    await page.getByTestId('feeder-album').click();
    await expect(page.getByTestId('album-page-count')).toHaveText('1 z 7');
    // The next day it has gone home; its sticker stays.
    await page.clock.setSystemTime(new Date(2026, 11, 10, 9));
    await page.goto('/1/me/feeder');
    await expect(page.getByTestId('feeder-guest')).toHaveAttribute('data-guest', '');
    expect(results(api)).toBe(1);
  });

  test.describe('wishes', () => {
    const seen = ['a', 'b', 'c', 'd', 'e'];
    test.use({
      storage: {
        ...LOGGED_IN,
        [WISHES]: JSON.stringify({
          version: 1,
          open: null,
          made: 1,
          lastDay: '2026-12-09',
          games: 0,
          fulfilled: ['ladybird-flower'],
          joy: null,
          seen,
        }),
        [FEEDER]: JSON.stringify({ version: 1, food: null, visitor: null, visited: [], seen }),
      },
    });

    test('a new wish needs 5 games and 2 days; a gift gives joy and a sticker', async ({
      page,
    }) => {
      const five = ['f', 'g', 'h', 'i', 'j'].map((id) => game(id, 9));
      const api = await fakeApi(
        page,
        {},
        { ...STORED, recent: [...seen.map((id) => game(id)), ...five] },
      );
      // 5 games, but the last wish came today.
      await page.goto('/1/me/feeder');
      await expect(page.getByTestId('feeder-wish')).toHaveAttribute('data-wish', '');
      await expect(page.getByTestId('feeder-wish')).toContainText('Kamarádi teď nic nepotřebují');
      // A day later: still not.
      await page.clock.setSystemTime(new Date(2026, 11, 10, 12));
      await page.reload();
      await expect(page.getByTestId('feeder-wish')).toHaveAttribute('data-wish', '');
      // Two days later: the snail wishes for lettuce.
      await page.clock.setSystemTime(new Date(2026, 11, 11, 8));
      await page.reload();
      await expect(page.getByTestId('feeder-wish')).toHaveAttribute('data-wish', 'snail-lettuce');
      await expect(page.getByTestId('feeder-message')).toHaveText('Šnek má přání 💌');
      await page.getByTestId('feeder-gift').click();
      await expect(page.getByTestId('feeder-confirm').getByRole('heading')).toHaveText(
        'Darovat salát za 2 🌰?',
      );
      await page.getByTestId('feeder-yes').click();
      await expect(page.getByTestId('feeder-joy')).toHaveText('🐌 Šnek má radost! 💛');
      await expect(page.getByTestId('feeder-balance')).toHaveText('🌰 98');
      // The wish never comes back by itself; the sticker is in the album.
      await page.reload();
      await expect(page.getByTestId('feeder-wish')).toHaveAttribute('data-wish', '');
      await page.goto('/1/me/album/nest-gifts');
      await expect(page.getByTestId('album-page-count')).toHaveText(/^2 z \d+$/);
      expect(api.calls().filter((c) => c !== 'GET /api/progress/1')).toEqual([]);
    });
  });

  for (const [width, height] of [
    [360, 740],
    [844, 390],
    [1280, 800],
  ])
    test(
      `garden and feeder fit ${width} × ${height}: no sideways scroll, 48px controls`,
      { tag: '@touch' },
      async ({ page }) => {
        await fakeApi(page, {}, STORED);
        await page.setViewportSize({ width, height });
        await page.goto('/1/me/garden');
        await expect(page.getByTestId('garden-plots')).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(
          0,
        );
        // The can and its buttons are in view at the start.
        const water = (await page.getByTestId('garden-water-math').boundingBox())!;
        expect(water.y + water.height).toBeLessThanOrEqual(height);
        for (const control of await page
          .locator('[data-testid^="garden-plot-"], [data-testid^="garden-water-"]')
          .all())
          expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(48);
        await page.goto('/1/me/feeder');
        await expect(page.getByTestId('feeder-foods')).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(
          0,
        );
        for (const control of await page.locator('[data-testid^="feeder-buy-"]').all())
          expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(48);
      },
    );
});
