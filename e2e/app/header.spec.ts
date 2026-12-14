import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures';

/**
 * How far each header icon's centre is from the optical centre of the text it
 * stands before: halfway between the baseline and the cap height of the text's
 * first line, from the font's own metrics (Baloo 2's line box is tall above the
 * letters, so the box centre is not where the eye puts it).
 */
async function offsets(page: Page): Promise<{ icon: string; off: number }[]> {
  return page.evaluate(() => {
    const out: { icon: string; off: number }[] = [];
    const canvas = document.createElement('canvas').getContext('2d')!;
    for (const icon of document.querySelectorAll<HTMLElement>(
      '[data-testid="header-title"] .title-icon, .header-sub .section-icon, .header-sub .section-emoji',
    )) {
      if (!icon.offsetParent) continue; // hidden (the title in a phone game)
      const text = icon.nextElementSibling as HTMLElement;
      const node = [...text.childNodes].find((n) => n.nodeType === 3 && n.textContent!.trim())!;
      const range = document.createRange();
      range.setStart(node, 0);
      range.setEnd(node, 1);
      const line = range.getClientRects()[0];
      const style = getComputedStyle(text);
      canvas.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      const m = canvas.measureText('H');
      const baseline = line.top + m.fontBoundingBoxAscent;
      const centre = baseline - m.actualBoundingBoxAscent / 2;
      const box = icon.getBoundingClientRect();
      out.push({ icon: icon.className, off: box.top + box.height / 2 - centre });
    }
    return out;
  });
}

/** The tops of the subtitle's visible texts (grade, dot, section): one line, one top. */
async function subtitleTops(page: Page): Promise<number[]> {
  return page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('[data-testid="header-subtitle"] .line')]
      .filter((el) => el.offsetParent)
      .map((el) => {
        const range = document.createRange();
        range.selectNodeContents(el);
        return range.getClientRects()[0].top;
      }),
  );
}

const pages = [
  ['subject menu', '/1/english'],
  ['word set menu (emoji section)', '/1/english/unit1'],
  ['game (emoji section)', '/1/english/unit1/quiz'],
  ['math section (icon section)', '/1/math/pyramids'],
  ['math game', '/1/math/pyramids/mixed'],
  ['clock game', '/2/world/clock/analog'],
  // Pages outside the subjects (PageShell): an emoji title in its disc.
  ['login (emoji title)', '/login'],
  ['grade picker', '/grades'],
  ['not found', '/no-such-page'],
] as const;

test(
  'the game header on a phone: the section icon on the text centre',
  { tag: '@touch' },
  async ({ page }) => {
    if (page.viewportSize()!.width > 600) await page.setViewportSize({ width: 390, height: 800 });
    await page.goto('/1/english/unit1/quiz');
    await expect(page.getByTestId('header-timer')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const found = await offsets(page);
    expect(found.map((f) => f.icon)).toEqual([expect.stringContaining('section-emoji')]);
    expect(Math.abs(found[0].off)).toBeLessThanOrEqual(2);
  },
);

for (const width of [360, 390, 1280]) {
  test(`every header row at ${width}px: icons on the text centre`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    for (const theme of ['morning', 'night']) {
      // Init scripts run in order: the last theme set wins.
      await page.addInitScript((t) => localStorage.setItem('hrave-uceni:theme', t), theme);
      for (const [name, url] of pages) {
        await page.goto(url);
        await expect(page.getByTestId('header-subtitle')).toBeVisible();
        await expect(page.locator('body')).toHaveClass(new RegExp(theme));
        await page.evaluate(() => document.fonts.ready);
        const found = await offsets(page);
        expect(found.length, name).toBeGreaterThan(0);
        const tops = await subtitleTops(page);
        expect(
          Math.max(...tops) - Math.min(...tops),
          `${name}: subtitle ${tops}`,
        ).toBeLessThanOrEqual(1);
        for (const f of found)
          expect(Math.abs(f.off), `${name}: ${f.icon} ${f.off}`).toBeLessThanOrEqual(2);
      }
    }
  });
}

/**
 * A browser without text-box (Firefox): the trim is gone and the @supports
 * fallback applies (copied out of its @supports block here, as Chromium has
 * text-box). The icons stay within 2px of the text centre.
 */
async function withoutTextBox(page: Page) {
  // The header's styles may still be loading: wait until the fallback is there.
  await expect
    .poll(() =>
      page.evaluate(() => {
        const fallback: string[] = [];
        for (const sheet of document.styleSheets)
          for (const rule of sheet.cssRules)
            if (rule instanceof CSSSupportsRule && /not.*text-box/.test(rule.conditionText))
              for (const inner of rule.cssRules) {
                // More specific than the page's own rules, whatever order the sheets load in.
                const { selectorText, style } = inner as CSSStyleRule;
                const selector = selectorText.split(',').map((x) => `html ${x}`);
                fallback.push(`${selector.join(',')} { ${style.cssText} }`);
              }
        if (fallback.length === 0) return 0;
        const style = document.createElement('style');
        style.textContent = `html .line { text-box: normal !important; } ${fallback.join(' ')}`;
        document.head.append(style);
        return fallback.length;
      }),
    )
    .toBeGreaterThan(0);
  // The page clock holds transitions back: end them, so the new values are in place.
  await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
}

for (const width of [360, 1280]) {
  test(`without text-box at ${width}px: the fallback keeps icons on the text centre`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    for (const [name, url] of pages) {
      await page.goto(url);
      await expect(page.getByTestId('header-subtitle')).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      await withoutTextBox(page);
      const trimmed = await page
        .locator('.line')
        .first()
        .evaluate((el) => getComputedStyle(el).getPropertyValue('text-box'));
      expect(trimmed).toBe('normal');
      const found = await offsets(page);
      expect(found.length, name).toBeGreaterThan(0);
      for (const f of found)
        expect(Math.abs(f.off), `${name}: ${f.icon} ${f.off}`).toBeLessThanOrEqual(2);
    }
  });
}

test(
  'at 360px the menu button stays clear of the back link, the timer and the title',
  { tag: '@touch' },
  async ({ page }) => {
    if (page.viewportSize()!.width > 360) await page.setViewportSize({ width: 360, height: 740 });
    type Box = { x: number; y: number; width: number; height: number };
    const apart = (a: Box, b: Box) =>
      a.x + a.width <= b.x ||
      b.x + b.width <= a.x ||
      a.y + a.height <= b.y ||
      b.y + b.height <= a.y;
    for (const [name, url] of pages) {
      await page.goto(url);
      await expect(page.getByTestId('header-subtitle')).toBeVisible();
      const menu = (await page.getByTestId('menu-button').boundingBox())!;
      expect(menu.height, name).toBeGreaterThanOrEqual(48);
      expect(menu.x + menu.width, name).toBeLessThanOrEqual(360);
      const others = ['header-back', 'header-timer', 'header-title', 'header-subtitle'];
      for (const id of others) {
        const el = page.getByTestId(id);
        if (!(await el.isVisible())) continue;
        expect(apart(menu, (await el.boundingBox())!), `${name}: ${id}`).toBe(true);
      }
    }
  },
);
