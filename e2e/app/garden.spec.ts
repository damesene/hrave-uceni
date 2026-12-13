import type { Page } from '@playwright/test';
import { emptyGarden, type GardenState } from '../../src/lib/garden/garden';
import { emptyWishes } from '../../src/lib/nest/wishes';
import { GARDENS, WISHES } from '../../src/lib/economy/yard';
import type { WalletFile } from '../../src/lib/economy/wallet';
import { fakeApi, LOGGED_IN, PROFILE, PROGRESS, wallet, type FakeApi } from '../accounts-fake';
import { expect, test } from '../fixtures';
import { answerQuiz, expectRound, skipPause } from '../play';

/**
 * The garden, the feeder and the friends' wishes (docs/plans/accounts.md, F6b)
 * against the fake API: all of it lives in the account's wallet. Sowing, food
 * and gifts are one request each (POST /api/shop); moving, pulling out and
 * picking ride with the next results batch; just looking asks nothing beyond
 * the app start. Games bring rain, weeds, the visitor and wishes through the
 * same ledger lines as on the API.
 */

test.use({ allowedErrors: ['/api/'] });

/** Wednesday 9 December 2026, noon (local time). */
const NOON = new Date(2026, 11, 9, 12).getTime();
const at = (month: number, day: number) => new Date(2026, month - 1, day, 10).toISOString();
const item = (l: number, t = at(12, 8)) => ({ l, r: 2, w: 2, t });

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
/** Only math facts known: every weed is a Příklady question. */
const MATH_KNOWN = {
  ...STORED,
  items: {
    ...STORED.items,
    'en:bag:en-cs': item(2),
    'en:book:cs-en': item(2),
    'math:7-2': item(4),
  },
};

const daisy = { seed: 'daisy', growth: 0, fruit: 0, cared: false };
/** The grade the specs play in (the account has none; the garden is the grade's). */
const GRADE = '1';
/** A wallet of 100 acorns with grade 1's garden (and anything else in its parts). */
function purse(garden: Partial<GardenState> = {}, parts: Record<string, unknown> = {}): WalletFile {
  const w = wallet({ acorns: 100 });
  return {
    ...w,
    parts: {
      ...w.parts,
      [GARDENS.key]: { [GRADE]: { ...emptyGarden(GRADE), ...garden } },
      ...parts,
    },
  };
}
/** What this device last showed of the garden (the "Od minule" lines count from it). */
const seenGarden = (games: number, weeds = 0) => ({
  'hrave-uceni:yard-seen': JSON.stringify({
    login: PROFILE.login,
    gardens: { [GRADE]: { games, weeds, fruit: 0 } },
  }),
});

/** The fake API at the page clock's time. */
async function open(page: Page, w: WalletFile, progress: object = STORED): Promise<FakeApi> {
  await page.clock.install({ time: NOON });
  return fakeApi(page, {}, progress, PROFILE, { wallet: w, now: () => NOON });
}

const count = (api: FakeApi, call: string) => api.calls().filter((c) => c === call).length;
const results = (api: FakeApi) => count(api, 'POST /api/results');
const shops = (api: FakeApi) => count(api, 'POST /api/shop');
const beyondStart = (api: FakeApi) => api.calls().filter((c) => c !== 'GET /api/progress');

interface SentBatch {
  games: {
    game: string;
    variant?: string;
    finished: boolean;
    answers: { item: string; right: boolean }[];
  }[];
  changes?: { kind: string; grade: string; args: object }[];
}
const sent = (api: FakeApi): SentBatch[] =>
  api.requests
    .filter((r) => r.url().endsWith('/api/results'))
    .map((r) => r.postDataJSON() as SentBatch);
const sentGames = (api: FakeApi) => sent(api).flatMap((b) => b.games);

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

  test('just looking asks nothing: only the app start', async ({ page }) => {
    const api = await open(page, purse());
    await page.goto('/1/me');
    await expect(page.getByTestId('me-garden-what')).toHaveText('Sázej a zalévej 🌱');
    await page.getByTestId('me-garden').click();
    await expect(page.getByTestId('garden-plots')).toHaveAttribute('data-count', '6');
    await page.getByTestId('garden-plot-0').click();
    await expect(page.getByTestId('garden-dialog')).toBeVisible();
    await page.getByTestId('garden-cancel').click();
    await page.getByTestId('garden-feeder').click();
    await expect(page).toHaveURL('/1/me/feeder');
    await expect(page.getByTestId('feeder-guest')).toHaveText('Dnes tu zatím nikdo není');
    await page.getByTestId('feeder-album').click();
    await expect(page.getByTestId('album-page')).toHaveAttribute('data-page', 'nest-visits');
    await expect(page.getByTestId('album-page-count')).toHaveText('7 nálepek');
    await page.goto('/1/me/album');
    await expect(page.getByTestId('album-nest')).toBeVisible();
    await page.goto('/1/me/nest');
    await expect(page.getByTestId('nest-garden')).toHaveAttribute('href', '/1/me/garden');
    await expect(page.getByTestId('nest-feeder')).toHaveAttribute('href', '/1/me/feeder');
    expect(beyondStart(api)).toEqual([]);
  });

  test('sow (one request), then water by keyboard: a math round of 5, one batch, the flower blooms', async ({
    page,
  }) => {
    const api = await open(page, purse());
    await page.goto('/1/me/garden');
    await expect(page.getByTestId('garden-balance')).toHaveText('🌰 100');
    // Sowing: pick a seed, confirm with its price.
    await page.getByTestId('garden-plot-0').click();
    await page.getByTestId('garden-pick-daisy').click();
    await expect(page.getByTestId('garden-dialog').getByRole('heading')).toHaveText(
      'Zasadit sedmikrásku za 2 🌰?',
    );
    await page.getByTestId('garden-yes').click();
    await expect(page.getByTestId('garden-balance')).toHaveText('🌰 98');
    await expect(page.getByTestId('garden-plot-0')).toHaveAttribute('data-stage', 'seed');
    expect(beyondStart(api)).toEqual(['POST /api/shop']);
    expect(api.wallet().acorns).toBe(98);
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
    const [game] = sentGames(api);
    expect(game).toMatchObject({ game: 'math:problems', variant: 'garden', finished: true });
    expect(game.answers).toHaveLength(5);
    expect(game.answers.filter((a) => !a.right)).toHaveLength(1);

    await page.getByTestId('garden-done-back').click();
    await expect(page).toHaveURL('/1/me/garden');
    await expect(page.getByTestId('garden-plot-0')).toHaveAttribute('data-stage', 'grown');
    await expect(page.getByTestId('garden-water')).toHaveAttribute('data-water', '0');
    // The API made the same garden from the same lines.
    const stored = (api.wallet().parts?.[GARDENS.key] as Record<string, GardenState>)['1'];
    expect(stored).toMatchObject({ water: 0, games: 0 });
    expect(stored.plots[0]).toMatchObject({ seed: 'daisy', growth: 2 });
    // The round was the garden's own: no rain for it.
    await expect(page.getByTestId('garden-message')).toHaveCount(0);
    expect(beyondStart(api)).toEqual(['POST /api/shop', 'POST /api/results']);
  });

  test('water by touch: an English round of 5 words', { tag: '@touch' }, async ({ page }) => {
    const api = await open(page, purse({ plots: [daisy, null, null, null, null, null] }));
    await page.goto('/1/me/garden');
    await page.getByTestId('garden-water-english').click();
    await expect(page).toHaveURL('/1/english/garden');
    await answerQuiz(page, 5, { wrong: [3] });
    await expect(page.getByTestId('garden-done-title')).toHaveText('Zalito! 💧');
    await expect.poll(() => results(api)).toBe(1);
    const [game] = sentGames(api);
    expect(game).toMatchObject({ game: 'english:quiz', variant: 'garden', finished: true });
    expect(game.answers).toHaveLength(5);
    await page.getByTestId('garden-done-back').click();
    await expect(page.getByTestId('garden-plot-0')).toHaveAttribute('data-stage', 'grown');
    expect(results(api)).toBe(1);
  });

  test.describe('since last time', () => {
    test.use({ storage: { ...LOGGED_IN, ...seenGarden(0) } });

    test('rain and weeds came with games, never by time', async ({ page }) => {
      await open(
        page,
        purse({
          plots: [{ ...daisy, growth: 2 }, null, null, null, null, null],
          games: 4,
          weeds: 1,
        }),
      );
      await page.goto('/1/me/garden');
      await expect(page.getByTestId('garden-message')).toHaveText(
        'Od minule 4× zapršelo 🌧️, vyrostl plevel 🌿',
      );
      await expect(page.getByTestId('garden-plot-0')).toHaveAttribute('data-stage', 'grown');
      await expect(page.getByTestId('garden-weeds').getByRole('link')).toHaveCount(1);
      // A day later and nothing played: nothing changes, nothing is news.
      await page.clock.setSystemTime(new Date(2026, 11, 10, 12));
      await page.reload();
      await expect(page.getByTestId('garden-weeds').getByRole('link')).toHaveCount(1);
      await expect(page.getByTestId('garden-message')).toHaveCount(0);
    });
  });

  test('a new device shows the garden as it is, with no burst of old news', async ({ page }) => {
    await open(page, purse({ games: 40, weeds: 3 }));
    await page.goto('/1/me/garden');
    await expect(page.getByTestId('garden-weeds').getByRole('link')).toHaveCount(3);
    await expect(page.getByTestId('garden-message')).toHaveCount(0);
    await page.goto('/1/me');
    await expect(page.getByTestId('me-garden-what')).toHaveText('Vyrostl plevel 🌿');
  });

  test('a game played rains on the garden', async ({ page }) => {
    const api = await open(page, purse({ plots: [daisy, null, null, null, null, null] }));
    await page.goto('/1/english/unit1/quiz');
    await answerQuiz(page, 3);
    await expect(page).toHaveURL(/\/1\/english\/unit1\/results/);
    await expect.poll(() => results(api)).toBe(1);
    await page.goto('/1/me/garden');
    await expect(page.getByTestId('garden-plot-0')).toHaveAttribute('data-stage', 'sprout');
    expect(api.wallet().parts?.[GARDENS.key]).toMatchObject({ '1': { games: 1 } });
  });

  test('right pulls a weed, wrong leaves it: "Zkusíme to příště"', async ({ page }) => {
    const api = await open(page, purse({ weeds: 2 }), MATH_KNOWN);
    await page.goto('/1/me/garden');
    const weeds = page.getByTestId('garden-weeds').getByRole('link');
    await expect(weeds).toHaveCount(2);
    const first = (await page.getByTestId('garden-weed-0').getAttribute('data-item'))!;
    await page.getByTestId('garden-weed-0').click();
    await expect(page).toHaveURL(`/1/math/garden?weed=${encodeURIComponent(first)}`);
    await expectRound(page, 1, 1);
    await solve(page);
    await expect(page.getByTestId('garden-done-title')).toHaveText('Plevel je pryč! 🌿');
    await page.getByTestId('garden-done-back').click();
    await expect(weeds).toHaveCount(1);

    await page.getByTestId('garden-weed-0').click();
    await solve(page, { wrongFirst: true });
    await expect(page.getByTestId('garden-done-title')).toHaveText('Zkusíme to příště 🌱');
    await expect(page.getByTestId('garden-done')).not.toContainText(/neumíš|chyb|prohrál/i);
    await page.getByTestId('garden-done-back').click();
    await expect(weeds).toHaveCount(1);
    // The first round went at once; the second rides with the next batch.
    expect(results(api)).toBe(1);
    expect(sentGames(api)[0]).toMatchObject({
      game: 'math:problems',
      variant: 'garden-weed',
      answers: [{ item: first, right: true }],
    });
    expect(api.wallet().parts?.[GARDENS.key]).toMatchObject({ '1': { weeds: 1 } });
    // A weed that is not up leads back to the garden.
    await page.goto(`/1/math/garden?weed=${encodeURIComponent('math:1+1')}`);
    await expect(page).toHaveURL('/1/me/garden');
  });

  test('moving, pulling out and picking ask nothing: they ride with the next batch', async ({
    page,
  }) => {
    const apple = { seed: 'apple', growth: 8, fruit: 1, cared: true };
    const api = await open(page, purse({ plots: [daisy, apple, null, null, null, null] }));
    await page.goto('/1/me/garden');
    await page.getByTestId('garden-plot-0').click();
    await page.getByTestId('garden-move').click();
    await page.getByTestId('garden-plot-4').click();
    await expect(page.getByTestId('garden-message')).toHaveText('Přesazeno 🌱');
    await expect(page.getByTestId('garden-plot-4')).toHaveAttribute('data-stage', 'seed');
    await page.getByTestId('garden-plot-1').click();
    await page.getByTestId('garden-harvest').click();
    await expect(page.getByTestId('garden-basket')).toBeVisible();
    await page.getByTestId('garden-plot-4').click();
    await page.getByTestId('garden-remove').click();
    await page.getByTestId('garden-yes').click();
    await expect(page.getByTestId('garden-plot-4')).toHaveAttribute('data-stage', 'empty');
    expect(beyondStart(api)).toEqual([]);
    // Still there after a reload (the queue is stored), and the next game takes them along.
    await page.reload();
    await expect(page.getByTestId('garden-basket')).toBeVisible();
    await page.goto('/1/english/unit1/quiz');
    await answerQuiz(page, 3);
    await expect.poll(() => results(api)).toBe(1);
    expect(sent(api)[0].changes?.map((c) => c.kind)).toEqual([
      'move-plant',
      'harvest',
      'remove-plant',
    ]);
    // Each change names the garden's grade (the page it was made on).
    expect(sent(api)[0].changes?.every((c) => c.grade === GRADE)).toBe(true);
    expect(api.wallet().parts?.[GARDENS.key]).toMatchObject({ '1': { basket: { apple: 2 } } });
  });

  test('food in the feeder (one request) brings its visitor with the next game; a sticker', async ({
    page,
  }) => {
    const api = await open(page, purse(), STORED);
    await page.goto('/1/me/feeder');
    await expect(page.getByTestId('feeder-food-apple')).toContainText('Ježek');
    await page.getByTestId('feeder-buy-apple').click();
    await expect(page.getByTestId('feeder-confirm').getByRole('heading')).toHaveText(
      'Dát do krmítka jablíčko za 2 🌰?',
    );
    await page.getByTestId('feeder-yes').click();
    await expect(page.getByTestId('feeder-balance')).toHaveText('🌰 98');
    await expect(page.getByTestId('feeder-food')).toHaveAttribute('data-food', 'apple');
    await expect(page.getByTestId('feeder-food-seeds')).toHaveAttribute('data-state', 'full');
    expect(shops(api)).toBe(1);
    // Looking again: nobody comes without a game.
    await page.reload();
    await expect(page.getByTestId('feeder-guest')).toHaveAttribute('data-guest', '');

    await page.goto('/1/english/unit1/quiz');
    await answerQuiz(page, 3);
    await expect(page).toHaveURL(/\/1\/english\/unit1\/results/);
    await expect.poll(() => results(api)).toBe(1);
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
    expect(shops(api)).toBe(1);
  });

  test('an open wish: the gift is one request, joy and a sticker', async ({ page }) => {
    const wishes = {
      ...emptyWishes(),
      made: 2,
      open: { id: 'snail-lettuce', day: '2026-12-09' },
      fulfilled: ['ladybird-flower'],
      lastDay: '2026-12-09',
    };
    const api = await open(page, purse({}, { [WISHES.key]: wishes }));
    await page.goto('/1/me/feeder');
    await expect(page.getByTestId('feeder-wish')).toHaveAttribute('data-wish', 'snail-lettuce');
    await page.getByTestId('feeder-gift').click();
    await expect(page.getByTestId('feeder-confirm').getByRole('heading')).toHaveText(
      'Darovat salát za 2 🌰?',
    );
    await page.getByTestId('feeder-yes').click();
    await expect(page.getByTestId('feeder-joy')).toHaveText('🐌 Šnek má radost! 💛');
    await expect(page.getByTestId('feeder-balance')).toHaveText('🌰 98');
    // The wish never comes back by itself; the sticker is in the album.
    await page.reload();
    await expect(page.getByTestId('feeder-wish')).toHaveAttribute('data-wish', '');
    await page.goto('/1/me/album/nest-gifts');
    await expect(page.getByTestId('album-page-count')).toHaveText(/^2 z \d+$/);
    expect(beyondStart(api)).toEqual(['POST /api/shop']);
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
        await open(page, purse({ weeds: 2 }));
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
        // "Můj pokrok" with its four tiles: no sideways scroll, the practice button in view.
        await page.goto('/1/me');
        await expect(page.getByTestId('me-garden')).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(
          0,
        );
        expect((await page.getByTestId('me-garden').boundingBox())!.height).toBeGreaterThanOrEqual(
          48,
        );
      },
    );
});
