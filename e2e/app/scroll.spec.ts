import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures';

// With a mouse only the content under the header scrolls: a scrollbar never
// spans the header, and showing one never moves it (SubjectShell).
test.use({ viewport: { width: 900, height: 600 } });

const scrollTop = (page: Page) => page.getByTestId('scroll-area').evaluate((el) => el.scrollTop);

test('the menu scrolls under a header that stays put', async ({ page }) => {
  await page.goto('/1/english/unit1');
  const header = page.locator('header');
  const before = await header.boundingBox();
  await page.getByText('Nastavení').click();
  const area = page.getByTestId('scroll-area');
  await expect.poll(() => area.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
  // The page itself never scrolls.
  expect(
    await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight),
  ).toBe(true);
  await area.hover();
  await expect(async () => {
    await page.mouse.wheel(0, 400);
    expect(await scrollTop(page)).toBeGreaterThan(0);
  }).toPass();
  expect(await header.boundingBox()).toEqual(before);
});

const scrollTo = (page: Page, y: number) =>
  page.getByTestId('scroll-area').evaluate((el, top) => el.scrollTo(0, top), y);
const tall = (page: Page) =>
  page.getByTestId('scroll-area').evaluate((el) => el.scrollHeight - el.clientHeight);

// Clicks go through dispatchEvent: a real click first scrolls the link into view.
for (const [menu, link, next] of [
  ['/1/english/unit1', 'header-back', '/1/english'],
  ['/1/math/pyramids', 'header-back', '/1/math'],
] as const) {
  test(`${menu}: the next page starts at the top, back returns to where it was`, async ({
    page,
  }) => {
    // Short enough that the subject's home page scrolls too.
    await page.setViewportSize({ width: 900, height: 360 });
    await page.goto(menu);
    await page.getByText('Nastavení').click();
    await scrollTo(page, 80);
    await expect.poll(() => scrollTop(page)).toBe(80);
    await page.getByTestId(link).dispatchEvent('click');
    await expect(page).toHaveURL(next);
    // Tall enough to keep 80: a reset to the top is what makes it 0.
    await expect.poll(() => tall(page)).toBeGreaterThan(80);
    await expect.poll(() => scrollTop(page)).toBe(0);
    await page.goBack();
    await expect(page).toHaveURL(menu);
    await expect.poll(() => scrollTop(page)).toBe(80);
  });
}

test('the position survives leaving the subject and coming back', async ({ page }) => {
  await page.goto('/1/english/unit1');
  await page.getByText('Nastavení').click();
  await scrollTo(page, 80);
  await expect.poll(() => scrollTop(page)).toBe(80);
  await page.getByTestId('header-back').dispatchEvent('click');
  await expect(page).toHaveURL('/1/english');
  await page.getByTestId('header-back').dispatchEvent('click');
  await expect(page).toHaveURL('/1');
  await page.goBack();
  await page.goBack();
  await expect(page).toHaveURL('/1/english/unit1');
  await expect.poll(() => scrollTop(page)).toBe(80);
});
