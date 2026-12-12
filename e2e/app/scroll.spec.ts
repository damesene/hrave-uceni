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
    await page.setViewportSize({ width: 900, height: 300 });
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

// The page change moves the content 8px down for a moment: the shell clips it,
// so the document never grows and no window scrollbar flashes over the header.
test('a page change never makes the window scroll', async ({ page }) => {
  await page.addInitScript(() => {
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (keyframes, options) {
      const a = animate.call(this, keyframes, options);
      if (typeof options === 'object' && options.id === 'page-enter') a.pause();
      return a;
    };
  });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/2/math');
  await page.getByTestId('menu-pyramids').click();
  await expect(page.getByTestId('menu-addition')).toBeVisible();
  // Held at its start: the content is 8px down.
  await expect
    .poll(() =>
      page.evaluate(() => document.getAnimations().filter((a) => a.id === 'page-enter').length),
    )
    .toBe(1);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollHeight - document.documentElement.clientHeight,
  );
  expect(overflow).toBe(0);
});
