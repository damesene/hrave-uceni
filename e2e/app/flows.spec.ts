import { expect, test } from '../fixtures';

/** Characterization of today's flows (plan step 0.8). */

test.describe('settings survive a reload', () => {
  test('theme', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('menu-button').click();
    await page.getByTestId('menu-theme').click();
    await page.locator('[data-testid="theme-option"][data-value="night"]').click();
    await expect(page.getByTestId('app-menu')).toHaveCount(0);
    await page.reload();
    await expect(page.locator('body')).toHaveClass(/night/);
    // The menu's "Téma" shows the night's own drawn icon, as does each option.
    await page.getByTestId('menu-button').click();
    await expect(page.getByTestId('menu-theme').locator('svg')).toHaveAttribute(
      'data-kind',
      'night',
    );
    await expect(page.getByTestId('menu-theme')).toContainText('Noc');
    await page.getByTestId('menu-theme').click();
    for (const kind of ['auto', 'morning', 'afternoon', 'evening', 'night'])
      await expect(
        page.locator(`[data-testid="theme-option"][data-value="${kind}"] svg`),
      ).toHaveAttribute('data-kind', kind);
    await expect(page.locator('[data-testid="theme-option"][data-value="night"]')).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });
});

// A tap on the owl (an svg with role="button") showed the browser's black focus box.
// The owl has no rule of its own: global.css hides the outline of a focus that is not visible.
test('tapping the owl shows no focus box', { tag: '@touch' }, async ({ page, hasTouch }) => {
  for (const url of ['/grades', '/1']) {
    await page.goto(url);
    const owl = page.getByRole('button', { name: 'Sova' });
    await (hasTouch ? owl.tap() : owl.click());
    await expect(owl).toBeFocused();
    expect(await owl.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('none');
    // Logged out a tap only waves (no flying away, no navigation; any request fails the test).
    await expect(owl.getByTestId('owl-guide')).toHaveAttribute('data-play', 'wave');
    await expect(page).toHaveURL(url);
  }
});

// The done screen's owl stands on the medal and reacts to it (results by URL).
for (const [correct, reaction, medal] of [
  [10, 'gold', '🥇'],
  [7, 'silver', '🥈'],
  [2, 'bronze', '🥉'],
] as const) {
  test(`the owl on a ${reaction} medal`, async ({ page }) => {
    await page.goto(`/1/english/unit1/results?correct=${correct}&total=10&mode=score`);
    const done = page.getByTestId('done-medal');
    await expect(done).toHaveText(medal);
    await expect(done).toHaveAttribute('data-reaction', reaction);
    await expect(done.locator('[data-owl]')).toHaveAttribute('data-owl', reaction);
    await expect(done.locator('svg[data-medal]')).toHaveAttribute('data-medal', reaction);
    // The owl stands on the medal: its feet overlap the top of the ribbon, centred.
    const owl = (await done.getByTestId('owl-guide').boundingBox())!;
    const ribbon = (await done.locator('svg[data-medal]').boundingBox())!;
    expect(owl.y + owl.height).toBeGreaterThan(ribbon.y);
    expect(Math.abs(owl.x + owl.width / 2 - (ribbon.x + ribbon.width / 2))).toBeLessThan(2);
  });
}

// Each subject menu has its owl guide with the subject's prop; the 404 page a plain one.
test('the owl guide on the subject menus and the 404 page', async ({ page }) => {
  for (const [url, owl] of [
    ['/1/english', 'english'],
    ['/1/math', 'math'],
    ['/2/world', 'world'],
    ['/1/english/nope', 'plain'],
  ] as const) {
    await page.goto(url);
    await expect(page.getByTestId('owl-guide')).toHaveAttribute('data-owl', owl);
  }
});

// On a phone the menu owl sits above the cards, small: the first cards stay on screen.
test('the menu owl leaves the games on screen on a phone', { tag: '@touch' }, async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  for (const [url, card] of [
    ['/1/english', 'menu-category'],
    ['/1/math', 'menu-learn'],
  ] as const) {
    await page.goto(url);
    await expect(page.getByTestId(card).first()).toBeInViewport({ ratio: 1 });
    const owl = (await page.getByTestId('owl-guide').boundingBox())!;
    // 120px wide on phones (the bubble words stay 12px or larger).
    expect(owl.height).toBeLessThan(125);
  }
});

test('the menu button is on every kind of page and opens by keyboard', async ({ page }) => {
  for (const url of ['/grades', '/1', '/1/english', '/1/math/pyramids/mixed', '/login', '/nic']) {
    await page.goto(url);
    const button = page.getByTestId('menu-button');
    await expect(button, url).toBeVisible();
    await button.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('menuitem').first(), url).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(page.getByTestId('menu-theme'), url).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('app-menu'), url).toHaveCount(0);
    await expect(button, url).toBeFocused();
  }
});
