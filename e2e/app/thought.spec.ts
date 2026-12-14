import type { Locator, Page } from '@playwright/test';
import type { WalletFile } from '../../src/lib/economy/wallet';
import { TAME_VISITS } from '../../src/lib/economy/numbers';
import { emptyNest } from '../../src/lib/nest/state';
import { emptyWishes } from '../../src/lib/nest/wishes';
import { fakeApi, LOGGED_IN, PROFILE, PROGRESS, wallet, type FakeApi } from '../accounts-fake';
import { expect, test } from '../fixtures';

/*
 * The owl's thought bubble (docs/plans/accounts.md, "Thought bubble") in the
 * nest: one thought from the wallet (a wish, the garden, hunger; never a shop
 * item or a price), tapping it goes there, ✕ hides it for the local day (a
 * 44px target). On "Můj pokrok" the same news (never hunger) is a line in the
 * owl's speech bubble and a badge on the world's tile. No request of its own.
 */

const DAY = 24 * 60 * 60 * 1000;
const START = new Date(2026, 11, 9, 12).getTime();

test.use({ storage: LOGGED_IN, allowedErrors: ['/api/'] });

async function open(page: Page, over: Partial<WalletFile> = {}, at = START): Promise<FakeApi> {
  await page.clock.install({ time: at });
  return fakeApi(page, {}, PROGRESS, PROFILE, { wallet: wallet(over), now: () => at });
}

/** The ladybird tamed (only friends wish: three visits) and her wish open. */
const wishing = {
  parts: {
    animals: { version: 1, food: {}, visits: { ladybird: TAME_VISITS }, today: null },
    wishes: { ...emptyWishes(), made: 1, open: { id: 'ladybird-strawberry', day: '2026-12-08' } },
  },
};

/** The two boxes do not overlap. */
async function apart(a: Locator, b: Locator) {
  const [x, y] = [await a.boundingBox(), await b.boundingBox()];
  expect(x && y).toBeTruthy();
  const overlap =
    x!.x < y!.x + y!.width &&
    y!.x < x!.x + x!.width &&
    x!.y < y!.y + y!.height &&
    y!.y < x!.y + x!.height;
  expect(overlap, `${JSON.stringify(x)} ${JSON.stringify(y)}`).toBe(false);
}

test.describe('on Můj pokrok', () => {
  test(
    "a friend's wish is news in the owl's speech bubble, and a badge on the world's tile",
    { tag: '@touch' },
    async ({ page }) => {
      const api = await open(page, { acorns: 4, ...wishing });
      await page.goto('/1/me');
      // Not the thought cloud here: the owl says it (owner, 2026-12-14).
      await expect(page.getByTestId('owl-thought')).toHaveCount(0);
      const news = page.getByTestId('me-news');
      await expect(news).toHaveAttribute('data-kind', 'wish');
      await expect(news).toHaveText('Beruška by si moc přála jahůdku 🍓');
      const tile = page.getByTestId('me-tile-world');
      await expect(page.getByTestId('me-tile-world-badge')).toHaveText('🐞 přání');
      await tile.click();
      await expect(page).toHaveURL(/\/1\/me\/garden\?place=\w+/);
      await expect(page.getByTestId('world-wish')).toBeVisible();
      expect(api.calls()).toEqual(['GET /api/progress']);
    },
  );

  test('nothing new in the world: no news and no badge, even with acorns nearly enough for something', async ({
    page,
  }) => {
    // 4 acorns, the bow costs 5: the owl never wishes for a thing from the shop.
    await open(page, { acorns: 4 });
    await page.goto('/1/me');
    await expect(page.getByTestId('me-suggest')).toBeVisible();
    await expect(page.getByTestId('me-news')).toHaveCount(0);
    await expect(page.getByTestId('me-tile-world-badge')).toHaveCount(0);
  });
});

test.describe('in the nest', () => {
  test(
    "a friend's wish over the scene, clear of the owl; a tap goes to her in the world",
    { tag: '@touch' },
    async ({ page }) => {
      await open(page, { acorns: 4, ...wishing });
      await page.goto('/1/me/nest');
      const thought = page.getByTestId('owl-thought');
      await expect(thought).toHaveAttribute('data-kind', 'wish');
      const cloud = thought.getByTestId('owl-thought-go');
      await apart(cloud, page.getByTestId('nest-owl').locator('.owl-head'));
      await apart(cloud, page.getByTestId('nest-owl').locator('[data-slot="bubble"]'));
      await cloud.click();
      await expect(page).toHaveURL(/\/1\/me\/garden\?place=\w+/);
      await expect(page.getByTestId('world-wish')).toBeVisible();
    },
  );

  test('✕ hides it for the rest of the day; the next day it is back', async ({ page }) => {
    await open(page, { acorns: 4, ...wishing });
    await page.goto('/1/me/nest');
    // The ✕ is a 44px target.
    const hide = page.getByTestId('owl-thought-hide');
    const box = (await hide.boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
    await hide.click();
    await expect(page.getByTestId('owl-thought')).toHaveCount(0);
    await page.reload();
    await expect(page.getByTestId('nest-scene')).toBeVisible();
    await expect(page.getByTestId('owl-thought')).toHaveCount(0);
    // "Můj pokrok" still tells the news: the ✕ hides the cloud only.
    await page.goto('/1/me');
    await expect(page.getByTestId('me-news')).toHaveAttribute('data-kind', 'wish');
    await page.clock.setFixedTime(START + DAY);
    await page.goto('/1/me/nest');
    await expect(page.getByTestId('owl-thought')).toHaveAttribute('data-kind', 'wish');
  });

  test('a little hungry: a gentle thought that opens the garden (food is grown)', async ({
    page,
  }) => {
    const nest = {
      ...emptyNest(),
      meals: { lastFedAt: START - 4 * DAY, lastMeal: 'snack' as const, fed: {} },
    };
    await open(page, { acorns: 0, nest });
    // Never news on "Můj pokrok" (the nest is reached through the world).
    await page.goto('/1/me');
    await expect(page.getByTestId('me-suggest')).toBeVisible();
    await expect(page.getByTestId('me-news')).toHaveCount(0);
    await page.goto('/1/me/nest');
    const thought = page.getByTestId('owl-thought');
    await expect(thought.getByTestId('owl-thought-text')).toHaveText('Trochu mi kručí v bříšku 🍓');
    await thought.getByTestId('owl-thought-go').click();
    await expect(page).toHaveURL('/1/me/garden?place=flowerbed');
    await expect(page.getByTestId('world')).toBeVisible();
  });
});
