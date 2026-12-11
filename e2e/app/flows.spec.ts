import { expect, test } from '../fixtures';

/** Characterization of today's flows (plan step 0.8). */

test.describe('settings survive a reload', () => {
  test('theme', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('theme-button').click();
    await page.locator('[data-testid="theme-option"][data-value="night"]').click();
    await page.reload();
    await page.getByTestId('theme-button').click();
    await expect(page.locator('[data-testid="theme-option"][data-value="night"]')).toHaveClass(
      /active/,
    );
  });
});
