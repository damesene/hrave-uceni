import { audioLog, expect, test } from './fixtures';

test('landing page shows the subjects', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Hravé');
  await expect(page.locator('a[href="/1/english"]')).toBeVisible();
  await expect(page.locator('a[href="/1/math"]')).toBeVisible();
});

test('the audio fake plays a word in Czech, then in English', async ({ page }) => {
  await page.goto('/1/english/unit1/learn');
  const firstCard = page.locator('.learn-card').first();
  await firstCard.click();
  await expect(firstCard).not.toHaveClass(/speaking/);
  const played = await audioLog(page);
  expect(played).toHaveLength(2);
  expect(played[0]).toMatch(/^\/audio\/words\/.+_cs\.mp3$/);
  expect(played[1]).toMatch(/^\/audio\/words\/.+_en\.mp3$/);
});
