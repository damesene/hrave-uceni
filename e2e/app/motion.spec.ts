import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures';

/**
 * The app honours "reduce motion" (global.css, src/lib/motion.ts); the tests run
 * with it (playwright.config.ts). States stay visible, only the movement goes.
 */

/** CSS animations and transitions still running on the page. */
const running = (page: Page) =>
  page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length);

test('with reduced motion nothing on the page keeps moving', async ({ page }) => {
  await page.goto('/1');
  await expect(page.getByTestId('subject-english')).toBeVisible();
  await expect.poll(() => running(page)).toBe(0);
  // The same page without the setting does move (the sky, the background), so the check above means something.
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.reload();
  await expect(page.getByTestId('subject-english')).toBeVisible();
  await expect.poll(() => running(page)).toBeGreaterThan(0);
});

test('with reduced motion a card being read is still highlighted, without the pulse', async ({
  page,
}) => {
  // A word that keeps playing, so the card stays in its speaking state.
  await page.addInitScript(() => {
    (window as unknown as { Audio: unknown }).Audio = class {
      src = '';
      paused = true;
      onended = null;
      onerror = null;
      play() {
        this.paused = false;
        return Promise.resolve();
      }
      pause() {
        this.paused = true;
      }
    };
  });
  await page.goto('/1/english/unit1/learn');
  const card = page.getByTestId('learn-card').first();
  const look = () =>
    card.evaluate((el) => {
      const style = getComputedStyle(el);
      return { border: style.borderTopColor, background: style.backgroundColor };
    });
  const before = await look();
  await card.click();
  await expect(card).toHaveClass(/speaking/);
  // A 0.01 ms transition still ends on the next frame: poll, do not read once.
  await expect.poll(async () => (await look()).border).not.toBe(before.border);
  await expect.poll(async () => (await look()).background).not.toBe(before.background);
  await expect
    .poll(() =>
      card.evaluate((el) => el.getAnimations().filter((a) => a.playState === 'running').length),
    )
    .toBe(0);
});
