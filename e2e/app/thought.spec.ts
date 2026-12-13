import type { Locator, Page } from '@playwright/test';
import type { WalletFile } from '../../src/lib/economy/wallet';
import { emptyNest } from '../../src/lib/nest/state';
import { emptyWishes } from '../../src/lib/nest/wishes';
import { fakeApi, LOGGED_IN, PROFILE, PROGRESS, wallet, type FakeApi } from '../accounts-fake';
import { expect, test } from '../fixtures';

/*
 * The owl's thought bubble (docs/plans/accounts.md, "Thought bubble") on
 * "Můj pokrok" and in the nest: one thought from the wallet (a wish, the
 * garden, hunger, a saving goal), tapping it goes there, ✕ hides it for the
 * local day. No request of its own; clear of the header, the owl and the
 * cards.
 */

const DAY = 24 * 60 * 60 * 1000;
const START = new Date(2026, 11, 9, 12).getTime();

test.use({ storage: LOGGED_IN, allowedErrors: ['/api/'] });

async function open(page: Page, over: Partial<WalletFile> = {}, at = START): Promise<FakeApi> {
  await page.clock.install({ time: at });
  return fakeApi(page, {}, PROGRESS, PROFILE, { wallet: wallet(over), now: () => at });
}

/** The ladybird owned (only owned friends wish) and her wish open. */
const wishing = {
  nest: { ...emptyNest(), owned: [...emptyNest().owned, 'ladybird'] },
  parts: {
    wishes: { ...emptyWishes(), made: 1, open: { id: 'ladybird-flower', day: '2026-12-08' } },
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
    "a friend's wish, beside the owl and clear of everything; a tap goes to the feeder",
    { tag: '@touch' },
    async ({ page }) => {
      const api = await open(page, { acorns: 4, ...wishing });
      await page.goto('/1/me');
      const thought = page.getByTestId('owl-thought');
      await expect(thought).toHaveAttribute('data-kind', 'wish');
      await expect(thought.getByTestId('owl-thought-text')).toHaveText(
        'Beruška by si moc přála kytičku 🌼',
      );
      const cloud = thought.getByTestId('owl-thought-go');
      await apart(cloud, page.locator('header.sticky-header'));
      await apart(cloud, page.getByTestId('owl-guide').first());
      await apart(cloud, page.locator('.hello'));
      // Still: nothing of it moves.
      expect(await cloud.evaluate((el) => getComputedStyle(el).animationName)).toBe('none');
      await cloud.click();
      await expect(page).toHaveURL('/1/me/feeder');
      expect(api.calls()).toEqual(['GET /api/progress']);
    },
  );

  test('✕ hides it for the rest of the day; the next day it is back', async ({ page }) => {
    await open(page, { acorns: 4, ...wishing });
    await page.goto('/1/me');
    await page.getByTestId('owl-thought-hide').click();
    await expect(page.getByTestId('owl-thought')).toHaveCount(0);
    await page.reload();
    await expect(page.getByTestId('me-nest')).toBeVisible();
    await expect(page.getByTestId('owl-thought')).toHaveCount(0);
    // In the nest too: hidden is hidden.
    await page.goto('/1/me/nest');
    await expect(page.getByTestId('nest-scene')).toBeVisible();
    await expect(page.getByTestId('owl-thought')).toHaveCount(0);
    await page.clock.setFixedTime(START + DAY);
    await page.goto('/1/me');
    await expect(page.getByTestId('owl-thought')).toHaveAttribute('data-kind', 'wish');
  });

  test('nothing to think about: no bubble', async ({ page }) => {
    await open(page, { acorns: 0 });
    await page.goto('/1/me');
    await expect(page.getByTestId('me-nest')).toBeVisible();
    await expect(page.getByTestId('owl-thought')).toHaveCount(0);
  });
});

test.describe('in the nest', () => {
  test(
    'a saving goal over the scene, clear of the owl; a tap shows the thing in the shop',
    { tag: '@touch' },
    async ({ page }) => {
      await open(page, { acorns: 4 });
      await page.goto('/1/me/nest');
      const thought = page.getByTestId('owl-thought');
      await expect(thought).toHaveAttribute('data-kind', 'goal');
      await expect(thought.getByTestId('owl-thought-text')).toHaveText(
        'Chtěla bych mašli, ještě 1\u00a0🌰',
      );
      const cloud = thought.getByTestId('owl-thought-go');
      await apart(cloud, page.getByTestId('nest-owl').locator('.owl-head'));
      await apart(cloud, page.getByTestId('nest-owl').locator('[data-slot="bubble"]'));
      // On the wear tab already: go to another tab, then follow the thought.
      await page.getByTestId('nest-tab-friends').click();
      await cloud.click();
      await expect(page).toHaveURL('/1/me/nest?item=bow');
      await expect(page.getByTestId('nest-tab-wear')).toHaveAttribute('aria-selected', 'true');
      await expect(page.getByTestId('nest-item-bow')).toBeInViewport();
    },
  );

  test('a little hungry: a gentle thought that opens the food', async ({ page }) => {
    const nest = {
      ...emptyNest(),
      meals: { lastFedAt: START - 4 * DAY, lastMeal: 'snack' as const, fed: {} },
    };
    await open(page, { acorns: 0, nest });
    await page.goto('/1/me');
    const thought = page.getByTestId('owl-thought');
    await expect(thought.getByTestId('owl-thought-text')).toHaveText('Trochu mi kručí v bříšku 🍓');
    await thought.getByTestId('owl-thought-go').click();
    await expect(page).toHaveURL('/1/me/nest?tab=food');
    await expect(page.getByTestId('nest-tab-food')).toHaveAttribute('aria-selected', 'true');
  });
});
