import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures';

/** The page change's wait before the skeleton (SKELETON_DELAY_MS, page-motion.svelte.ts). */
const SKELETON_DELAY_MS = 400;

/**
 * Page changes (src/lib/page-motion.svelte.ts): the content under the header
 * fades in, and a load that takes a while (fetched content) shows a skeleton.
 */

/** Holds the matching requests until the test lets them go. */
async function hold(page: Page, url: string): Promise<() => void> {
  let release!: () => void;
  const released = new Promise<void>((resolve) => (release = resolve));
  await page.route(url, async (route) => {
    await released;
    await route.continue();
  });
  return release;
}

test('entering English from the grade page: a skeleton while the words load', async ({ page }) => {
  await page.goto('/1');
  const release = await hold(page, '**/content/grade-1/english/words.json');
  await page.getByTestId('subject-english').click();
  const skeleton = page.getByTestId('page-skeleton');
  await expect(skeleton).toBeVisible();
  await expect(skeleton).toHaveAttribute('aria-busy', 'true');
  await expect(page.getByTestId('subject-english')).toBeHidden();
  // In the subject's own shell: its header with the way back, its motif.
  await expect(page.getByTestId('header-title')).toContainText('Angličtina');
  await expect(page.getByTestId('header-back')).toHaveAttribute('href', '/1');
  await expect(page.getByTestId('subject-motif')).toBeAttached();
  release();
  await expect(page.getByTestId('menu-category').first()).toBeVisible();
  await expect(skeleton).toHaveCount(0);
  await expect(page.getByTestId('subject-motif')).toHaveCount(1);
});

// A first load that waits for its content: placeholders on the theme's sky
// (app.html), not a blank page in the default colours.
test('a first load shows placeholders on the stored theme until the app starts', async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem('hrave-uceni:theme', 'night'));
  const release = await hold(page, '**/content/grade-1/english/words.json');
  void page.goto('/1/english/unit1/quiz');
  const boot = page.getByTestId('boot');
  await expect(boot).toBeVisible();
  await expect(page.locator('body')).toHaveClass(/\bnight\b/);
  release();
  await expect(page.getByTestId('quiz-question')).toBeVisible();
  await expect(boot).toHaveCount(0);
});

// A fast start never flashes placeholders: they wait as long as the skeleton.
test('the first load shows no placeholders before 400 ms', async ({ page }) => {
  const release = await hold(page, '**/content/grade-1/english/words.json');
  void page.goto('/1/english/unit1/quiz');
  const boot = page.getByTestId('boot');
  await expect(boot).toBeAttached();
  await expect(boot).toBeHidden();
  await page.clock.runFor(SKELETON_DELAY_MS);
  await expect(boot).toBeVisible();
  release();
  await expect(page.getByTestId('quiz-question')).toBeVisible();
});

test('inside a subject the header stays while the dictionary loads', async ({ page }) => {
  await page.goto('/1/english/unit1');
  const release = await hold(page, '**/content/shared/dictionary.json');
  await page.getByTestId('menu-speech').click();
  const skeleton = page.getByTestId('page-skeleton');
  await expect(skeleton).toBeVisible();
  await expect(page.getByTestId('header-title')).toBeVisible();
  await expect(page.getByTestId('menu-speech')).toBeHidden();
  release();
  await expect(page).toHaveURL('/1/english/unit1/speech');
  await expect(skeleton).toHaveCount(0);
});

test('a page change without loading never shows the skeleton', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __skeleton: boolean };
    w.__skeleton = false;
    new MutationObserver(() => {
      if (document.querySelector('[data-testid="page-skeleton"]')) w.__skeleton = true;
    }).observe(document, { childList: true, subtree: true });
  });
  await page.goto('/1/english/unit1');
  await expect(page.getByTestId('menu-quiz')).toBeVisible();
  // The page clock moves only when the test moves it, a frame at a time: a busy
  // machine (a slow route chunk) cannot stretch the page change past the
  // skeleton's delay. The change is done within a few frames (never near the
  // delay), and afterwards the delay passes: its timer must be gone.
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  const change = async (go: () => Promise<void>, done: () => Promise<boolean>) => {
    await go();
    let elapsed = 0;
    while (!(await done())) {
      expect(elapsed, 'the page change is done within a few frames').toBeLessThan(
        SKELETON_DELAY_MS / 2,
      );
      await page.clock.runFor(16);
      elapsed += 16;
    }
    await page.clock.runFor(SKELETON_DELAY_MS * 4);
  };
  await change(
    () => page.getByTestId('menu-quiz').click(),
    () => page.getByTestId('quiz-question').isVisible(),
  );
  await expect(page).toHaveURL('/1/english/unit1/quiz');
  await change(
    () => page.getByTestId('header-back').click(),
    () => page.getByTestId('menu-quiz').isVisible(),
  );
  expect(await page.evaluate(() => (window as unknown as { __skeleton: boolean }).__skeleton)).toBe(
    false,
  );
});

/** Records the Web Animations the page starts with an id (the page change's is `page-enter`). */
async function recordAnimations(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __animations: { id: string; duration: unknown }[] };
    w.__animations = [];
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (keyframes, options) {
      if (typeof options === 'object' && options.id)
        w.__animations.push({ id: options.id, duration: options.duration });
      return animate.call(this, keyframes, options);
    };
  });
}
const pageEnters = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { __animations: { id: string }[] }).__animations.filter(
      (a) => a.id === 'page-enter',
    ),
  );

test('a page change lifts the content into place; the first load does not', async ({ page }) => {
  await recordAnimations(page);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/1/math');
  await expect(page.getByTestId('menu-pyramids')).toBeVisible();
  expect(await pageEnters(page)).toEqual([]);
  await page.getByTestId('menu-pyramids').click();
  await expect(page.getByTestId('menu-mixed')).toBeVisible();
  expect(await pageEnters(page)).toEqual([{ id: 'page-enter', duration: 200 }]);
});

test('with reduced motion a page change does not move', async ({ page }) => {
  await recordAnimations(page);
  await page.goto('/1/math');
  await page.getByTestId('menu-pyramids').click();
  await expect(page.getByTestId('menu-mixed')).toBeVisible();
  expect(await pageEnters(page)).toEqual([]);
});
