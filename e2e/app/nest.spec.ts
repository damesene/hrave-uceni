import type { Page } from '@playwright/test';
import { effectLog, expect, MINIMAL_SETTINGS, test } from '../fixtures';
import { skipPause } from '../play';

/*
 * The owl's nest and shop (accounts plan, A18) as a standalone mini-game over
 * the demo store: 100 pretend acorns, progress that leaves some items locked.
 */

const DEMO = 'hrave-uceni:nest-demo';
const DAY = 24 * 60 * 60 * 1000;

/** A demo nest with this many acorns (and anything else stored). */
function demo(balance: number, state: Record<string, unknown> = {}) {
  return {
    ...MINIMAL_SETTINGS,
    [DEMO]: JSON.stringify({ version: 1, balance, state: { version: 1, ...state } }),
  };
}

/** Requests to the API, counted from the start. */
function apiRequests(page: Page): string[] {
  const seen: string[] = [];
  page.on('request', (req) => {
    if (new URL(req.url()).pathname.startsWith('/api/')) seen.push(req.url());
  });
  return seen;
}

const owl = (page: Page) => page.getByTestId('nest-owl').getByTestId('owl-guide');

test.describe('nest', () => {
  test('a demo with pretend acorns, no request', async ({ page }) => {
    const api = apiRequests(page);
    await page.goto('/1/me/nest');
    await expect(page.getByTestId('nest-balance')).toHaveText('🌰 100');
    await expect(page.getByTestId('nest-demo')).toBeVisible();
    // The starters: the plain nest, "Ahoj!" on the owl, the wave.
    await expect(page.getByTestId('nest-scene')).toHaveAttribute('data-home', 'home-nest');
    await expect(owl(page).locator('[data-slot="bubble"]')).toHaveCount(1);
    // Every tab, every card.
    for (const tab of ['wear', 'friends', 'decor', 'home', 'sky', 'tricks', 'bubbles', 'food']) {
      await page.getByTestId(`nest-tab-${tab}`).click();
      await expect(page.getByTestId(`nest-tab-${tab}`)).toHaveAttribute('aria-selected', 'true');
      await expect(page.getByTestId('nest-items').locator('li').first()).toBeVisible();
    }
    expect(api).toEqual([]);
  });

  test('buy with a confirm step, wear, take off, keep', { tag: '@touch' }, async ({ page }) => {
    await page.goto('/1/me/nest');
    const card = page.getByTestId('nest-item-bow');
    await expect(page.getByTestId('nest-price-bow')).toHaveText('15 🌰');
    await card.getByTestId('nest-buy-bow').click();
    const dialog = page.getByTestId('nest-confirm');
    await expect(dialog).toContainText('Koupit mašli za 15 🌰?');
    await dialog.getByTestId('nest-yes').click();
    await expect(dialog).toBeHidden();
    await expect(page.getByTestId('nest-balance')).toHaveText('🌰 85');
    await expect(page.getByTestId('nest-message')).toHaveText('Hurá, koupeno! 🎉');
    // Bought means worn at once; the card says so.
    await expect(card).toHaveAttribute('data-state', 'used');
    await expect(card).toHaveClass(/\bis-chosen\b/);
    await expect(owl(page).locator('[data-slot="neck"]')).toHaveCount(1);

    // Taking off is free and keeps it.
    await card.getByTestId('nest-use-bow').click();
    await expect(card).toHaveAttribute('data-state', 'owned');
    await expect(owl(page).locator('[data-slot="neck"]')).toHaveCount(0);
    await expect(page.getByTestId('nest-balance')).toHaveText('🌰 85');
    await card.getByTestId('nest-use-bow').click();
    await expect(owl(page).locator('[data-slot="neck"]')).toHaveCount(1);

    await page.reload();
    await expect(page.getByTestId('nest-balance')).toHaveText('🌰 85');
    await expect(page.getByTestId('nest-item-bow')).toHaveAttribute('data-state', 'used');
    await expect(owl(page).locator('[data-slot="neck"]')).toHaveCount(1);
  });

  test('"Ne" buys nothing', async ({ page }) => {
    await page.goto('/1/me/nest');
    await page.getByTestId('nest-buy-beanie').click();
    await page.getByTestId('nest-no').click();
    await expect(page.getByTestId('nest-confirm')).toBeHidden();
    await expect(page.getByTestId('nest-balance')).toHaveText('🌰 100');
    await expect(page.getByTestId('nest-item-beanie')).toHaveAttribute('data-state', 'buy');
  });

  test('things of different slots are worn together', async ({ page }) => {
    await page.goto('/1/me/nest');
    for (const id of ['beanie', 'glasses']) {
      await page.getByTestId(`nest-buy-${id}`).click();
      await page.getByTestId('nest-yes').click();
      await expect(page.getByTestId(`nest-item-${id}`)).toHaveAttribute('data-state', 'used');
    }
    await expect(page.getByTestId('nest-balance')).toHaveText('🌰 35');
    await expect(page.getByTestId('nest-item-beanie')).toHaveAttribute('data-state', 'used');
  });

  test('a locked item says what unlocks it, calmly', async ({ page }) => {
    await page.goto('/1/me/nest');
    const card = page.getByTestId('nest-item-wizard-hat');
    await expect(card).toHaveAttribute('data-state', 'locked');
    await expect(page.getByTestId('nest-locked-wizard-hat')).toHaveText(
      '🔒 Odemkne se, až budeš umět 20 slovíček',
    );
    await expect(card.getByRole('button')).toHaveCount(0);
    await expect(page.getByTestId('nest-price-wizard-hat')).toHaveText('80 🌰');
  });

  test.describe('few acorns', () => {
    test.use({ storage: demo(10) });
    test('not enough: how many to collect, in the calm text colour', async ({ page }) => {
      await page.goto('/1/me/nest');
      await expect(page.getByTestId('nest-balance')).toHaveText('🌰 10');
      const note = page.getByTestId('nest-short-beanie');
      await expect(note).toHaveText('Ještě nasbírej 20 🌰');
      await expect(page.getByTestId('nest-buy-beanie')).toHaveCount(0);
      // The muted text colour, never the danger colour.
      const [color, muted, danger] = await note.evaluate((el) => {
        const probe = (v: string) => {
          const p = document.createElement('span');
          p.style.color = `var(${v})`;
          el.append(p);
          const c = getComputedStyle(p).color;
          p.remove();
          return c;
        };
        return [getComputedStyle(el).color, probe('--text-light'), probe('--danger')];
      });
      expect(color).toBe(muted);
      expect(color).not.toBe(danger);
      await expect(page.locator('[data-kind="wrong"]')).toHaveCount(0);
      await expect(page.getByTestId('nest-short-bow')).toHaveText('Ještě nasbírej 5 🌰');
      // Food is still in reach.
      await page.getByTestId('nest-tab-food').click();
      await expect(page.getByTestId('nest-buy-food-berries')).toBeVisible();
    });
  });

  test('homes come in order', async ({ page }) => {
    await page.goto('/1/me/nest');
    await page.getByTestId('nest-tab-home').click();
    await expect(page.getByTestId('nest-item-home-nest')).toHaveAttribute('data-state', 'used');
    await expect(page.getByTestId('nest-item-home-hollow')).toHaveAttribute('data-state', 'needs');
    await expect(page.getByTestId('nest-item-home-hollow')).toContainText('Nejdřív útulné hnízdo');
  });

  test.describe('rich', () => {
    test.use({ storage: demo(1000) });
    test('a new home changes the scene; things go into the nest', async ({ page }) => {
      await page.goto('/1/me/nest');
      await page.getByTestId('nest-tab-home').click();
      await page.getByTestId('nest-buy-home-cosy').click();
      await page.getByTestId('nest-yes').click();
      await expect(page.getByTestId('nest-scene')).toHaveAttribute('data-home', 'home-cosy');
      await expect(page.getByTestId('nest-item-home-hollow')).toHaveAttribute('data-state', 'buy');
      // Back to the plain nest, for free.
      await page.getByTestId('nest-use-home-nest').click();
      await expect(page.getByTestId('nest-scene')).toHaveAttribute('data-home', 'home-nest');

      await page.getByTestId('nest-tab-decor').click();
      await page.getByTestId('nest-buy-lantern').click();
      await page.getByTestId('nest-yes').click();
      const lantern = page.getByTestId('nest-scene').locator('[data-item="lantern"]');
      await expect(lantern).toHaveCount(1);
      await page.getByTestId('nest-use-lantern').click();
      await expect(lantern).toHaveCount(0);
    });

    test('tricks: tapping the owl, the hoot sounds', async ({ page }) => {
      await page.goto('/1/me/nest');
      await page.getByTestId('nest-owl').click();
      await expect(owl(page)).toHaveAttribute('data-play', 'wave');
      await page.getByTestId('nest-tab-tricks').click();
      await page.getByTestId('nest-buy-trick-hoot').click();
      await page.getByTestId('nest-yes').click();
      await expect(owl(page)).toHaveAttribute('data-play', 'hoot');
      await expect.poll(() => effectLog(page)).toEqual(['hoot']);
      // Taps go through her tricks in turn.
      await page.getByTestId('nest-owl').click();
      await expect(owl(page)).toHaveAttribute('data-play', 'wave');
      await page.getByTestId('nest-owl').click();
      await expect(owl(page)).toHaveAttribute('data-play', 'hoot');
    });
  });

  test('feeding: "Mňam, děkuju!", full, and again when full', async ({ page }) => {
    await page.goto('/1/me/nest');
    await expect(page.getByTestId('nest-fullness')).toHaveAttribute('data-fullness', 'content');
    await page.getByTestId('nest-tab-food').click();
    await page.getByTestId('nest-buy-food-apple').click();
    await expect(page.getByTestId('nest-confirm')).toContainText('Koupit sově jablíčko za 8 🌰?');
    await page.getByTestId('nest-yes').click();
    await expect(page.getByTestId('nest-message')).toHaveText('Mňam, děkuju!');
    await expect(page.getByTestId('nest-message')).toHaveAttribute('data-kind', 'info');
    await expect(owl(page)).toHaveAttribute('data-play', 'eat');
    await expect(owl(page).locator('[data-slot="hand"]')).toHaveCount(1);
    await expect(page.getByTestId('nest-fullness')).toHaveText('Sova je najedená 😊');
    await skipPause(page);
    await expect(owl(page).locator('[data-slot="hand"]')).toHaveCount(0);
    // Full, and still glad of a treat; food is never owned.
    await page.getByTestId('nest-buy-food-apple').click();
    await page.getByTestId('nest-yes').click();
    await expect(page.getByTestId('nest-balance')).toHaveText('🌰 84');
    await expect(page.getByTestId('nest-fullness')).toHaveAttribute('data-fullness', 'full');
  });

  test.describe('days without food', () => {
    test.use({
      storage: demo(100, {
        meals: { lastFedAt: Date.now() - 4 * DAY, lastMeal: 'feast', fed: { 'food-pie': 1 } },
      }),
    });
    test('only a little hungry, and the owl looks the same', async ({ page }) => {
      await page.goto('/1/me/nest');
      await expect(page.getByTestId('nest-fullness')).toHaveText('Sova je trochu hladová 🫐');
      await expect(owl(page)).toHaveAttribute('data-eyes', 'open');
    });
  });

  test('reduced motion: the friends and the sky hold still', async ({ page }) => {
    await page.goto('/1/me/nest');
    await page.getByTestId('nest-tab-friends').click();
    await page.getByTestId('nest-buy-butterfly').click();
    await page.getByTestId('nest-yes').click();
    const wings = page.getByTestId('nest-scene').locator('.move').first();
    await expect(wings).toHaveCount(1);
    const [count, duration] = await wings.evaluate((el) => {
      const s = getComputedStyle(el);
      return [s.animationIterationCount, parseFloat(s.animationDuration)];
    });
    expect(count).toBe('1');
    expect(duration).toBeLessThan(0.001);
  });

  for (const [width, height] of [
    [360, 740],
    [844, 390],
    [1280, 800],
  ])
    test(
      `fits ${width} × ${height}: no sideways scroll, 48px controls`,
      { tag: '@touch' },
      async ({ page }) => {
        await page.setViewportSize({ width, height });
        await page.goto('/1/me/nest');
        await expect(page.getByTestId('nest-scene')).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(
          0,
        );
        // The nest is in view at the start.
        const box = (await page.getByTestId('nest-scene').boundingBox())!;
        expect(box.y + box.height).toBeLessThanOrEqual(height);
        for (const control of await page
          .locator(
            '[data-testid^="nest-tab-"], [data-testid^="nest-buy-"], [data-testid="nest-owl"]',
          )
          .all())
          expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(48);
      },
    );
});
