import { audioLog, expect, test } from '../fixtures';

test('landing page shows the subjects', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL('/1');
  await expect(page.getByTestId('subject-english')).toHaveAttribute('href', '/1/english');
  await expect(page.getByTestId('subject-math')).toHaveAttribute('href', '/1/math');
});

test('the audio fake plays a word in Czech, then in English', async ({ page }) => {
  await page.goto('/1/english/unit1/learn');
  const firstCard = page.getByTestId('learn-card').first();
  await firstCard.click();
  await expect(firstCard).not.toHaveClass(/speaking/);
  const played = await audioLog(page);
  expect(played).toHaveLength(2);
  expect(played[0]).toMatch(/^\/audio\/words\/.+_cs\.mp3$/);
  expect(played[1]).toMatch(/^\/audio\/words\/.+_en\.mp3$/);
});
