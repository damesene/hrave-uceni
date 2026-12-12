import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures';

/** Glass cards (global.css --glass-*): really blurred, opaque with reduced transparency. */

const card = (page: Page) => page.getByTestId('menu-category').first();
const look = (page: Page) =>
  card(page).evaluate((el) => {
    const c = getComputedStyle(el);
    return { blur: c.backdropFilter, background: c.backgroundColor };
  });

test('menu cards blur what is behind them', async ({ page }) => {
  await page.goto('/1/english');
  await expect(card(page)).toBeVisible();
  const { blur, background } = await look(page);
  expect(blur).toContain('blur(6px)');
  // See-through: the tint (about a third) lets the sky and the motif through.
  expect(background).toMatch(/rgba\(.*, 0\.3\d*\)/);
});

test('with reduced transparency the cards are opaque', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'emulated through Chromium only');
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }],
  });
  // A light theme: the dark ones fall back to their own opaque card, not white.
  await page.addInitScript(() => localStorage.setItem('hrave-uceni:theme', 'morning'));
  await page.goto('/1/english');
  await expect(card(page)).toBeVisible();
  const { blur, background } = await look(page);
  expect(blur).toBe('none');
  expect(background).toBe('rgb(255, 255, 255)');
});

/**
 * Every glass element (backdrop-filter) blurs, and nothing above it is a
 * backdrop root: no ancestor with opacity below 1, filter, mask, clip-path or
 * will-change of those (any of them leaves the blur nothing to blur).
 */
const backdropRoots = (page: Page) =>
  page.evaluate(() => {
    const found: string[] = [];
    const glass = [...document.querySelectorAll<HTMLElement>('body *')].filter(
      (el) => getComputedStyle(el).backdropFilter.includes('blur') && el.offsetParent,
    );
    for (const el of glass) {
      for (let a = el.parentElement; a; a = a.parentElement) {
        const s = getComputedStyle(a);
        const bad = [
          Number(s.opacity) < 1 && `opacity ${s.opacity}`,
          s.filter !== 'none' && `filter ${s.filter}`,
          s.maskImage !== 'none' && `mask ${s.maskImage}`,
          s.clipPath !== 'none' && `clip-path ${s.clipPath}`,
          /opacity|filter|mask|clip-path/.test(s.willChange) && `will-change ${s.willChange}`,
        ].filter(Boolean);
        if (bad.length) found.push(`${a.tagName}.${a.className} above ${el.className}: ${bad}`);
      }
    }
    return { glass: glass.length, found };
  });

/** Pauses every page-change animation as it starts, so a test can step through it. */
async function holdPageEnter(page: Page) {
  await page.addInitScript(() => {
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (keyframes, options) {
      const a = animate.call(this, keyframes, options);
      if (typeof options === 'object' && options.id === 'page-enter') a.pause();
      return a;
    };
  });
}

/** Steps the held page change through its start, middle and end; glass blurs in each. */
async function expectBlurThroughout(page: Page) {
  const held = () =>
    page.evaluate(() => document.getAnimations().filter((a) => a.id === 'page-enter').length);
  await expect.poll(held).toBe(1);
  for (const at of [0, 100, 200]) {
    await page.evaluate((t) => {
      for (const a of document.getAnimations()) if (a.id === 'page-enter') a.currentTime = t;
    }, at);
    const { glass, found } = await backdropRoots(page);
    expect(glass, `${at} ms`).toBeGreaterThan(0);
    expect(found, `${at} ms`).toEqual([]);
  }
  await page.evaluate(() => {
    for (const a of document.getAnimations()) if (a.id === 'page-enter') a.finish();
  });
}

test('a page change never stops the glass blurring: menu, game and back', async ({ page }) => {
  await holdPageEnter(page);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/1/english/unit1');
  expect((await backdropRoots(page)).found).toEqual([]);
  await page.getByTestId('menu-quiz').click();
  await expect(page.getByTestId('quiz-question')).toBeVisible();
  await expectBlurThroughout(page);
  await page.getByTestId('header-back').click();
  await expect(page.getByTestId('menu-quiz')).toBeVisible();
  await expectBlurThroughout(page);
});

test('the skeleton gives way to the page without a frame of unblurred glass', async ({ page }) => {
  await holdPageEnter(page);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/1/math');
  // Kotlík's play page fetches its stories: held a while, the skeleton shows first.
  await page.route('**/content/shared/cauldron.json', async (route) => {
    await new Promise((r) => setTimeout(r, 1200));
    await route.continue();
  });
  await page.goto('/1/math/cauldron');
  await page.getByRole('link', { name: /Začít vařit/ }).click();
  await expect(page.getByTestId('page-skeleton')).toBeVisible();
  expect((await backdropRoots(page)).found).toEqual([]);
  await expect(page.getByTestId('page-skeleton')).toBeHidden();
  await expectBlurThroughout(page);
});
