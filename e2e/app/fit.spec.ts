import { expect, test } from '../fixtures';
import { fakeApi, LOGGED_IN } from '../accounts-fake';

/*
 * A page whose content fits does not scroll: no extra space below, on a phone
 * (the document) or with a mouse (the scroll area under the header). Chromium's
 * phone emulation has no address bar, so this cannot see a `100vh` page that is
 * too tall on a real phone: that guard is the unit test in tokens.test.ts
 * (no vh sizes). This spec catches extra space of any other kind.
 */
const SHORT_PAGES = [
  ['grade 2 Math menu', '/2/math'],
  ['Prvouka menu', '/2/world'],
  ['grade hub', '/2'],
  ['grade picker', '/grades'],
] as const;
const THEMES = ['morning', 'afternoon', 'evening', 'night'] as const;

for (const theme of THEMES)
  test.describe(theme, () => {
    test.use({ storage: { 'hrave-uceni:grade': '2', 'hrave-uceni:theme': theme } });

    for (const [name, url] of SHORT_PAGES)
      test(`${name}: nothing to scroll`, { tag: '@touch' }, async ({ page }) => {
        await page.goto(url);
        await expect(page.locator('a[href]').last()).toBeVisible();
        const fits = await page.evaluate(() => {
          const area = document.querySelector<HTMLElement>('[data-testid="scroll-area"]');
          return {
            document: document.scrollingElement!.scrollHeight - innerHeight,
            area: area ? area.scrollHeight - area.clientHeight : 0,
          };
        });
        expect(fits.document, 'document').toBeLessThanOrEqual(0);
        expect(fits.area, 'scroll area').toBeLessThanOrEqual(0);
      });
  });

// A phone: a lone last card takes the whole row, a pair shares it.
test('a lone last menu card spans the row on a phone', { tag: '@touch' }, async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/2/math');
  const cards = page.locator('.menu-grid > *');
  await expect(cards).toHaveCount(3);
  const [a, b, c] = await Promise.all(
    [0, 1, 2].map(async (i) => (await cards.nth(i).boundingBox())!),
  );
  const grid = (await page.locator('.menu-grid').boundingBox())!;
  expect(Math.abs(a.width - b.width)).toBeLessThan(1);
  expect(a.width).toBeLessThan(grid.width / 2);
  expect(Math.abs(c.width - grid.width)).toBeLessThan(1);
});

// Games whose whole task must be in view: nothing to scroll and every control inside
// the screen, on phones held upright (narrow, tall, wide) or on their side, and on a laptop.
const TO_WORDS = { 'hrave-uceni:grade-2:world:clock-direction': 'to-words' };
/**
 * `Math.random` pinned to the longest words of the analog clock to set: the 36th of
 * its 48 times at the default precision (15 minutes) is 9:45, "tři čtvrtě na 10".
 * A random round showed them in a quarter of the runs only.
 */
const LONGEST_ANALOG_TIME = 35.5 / 48;
const GAMES: [string, string, string, Record<string, string>, number?][] = [
  ['Math Learn', '/1/math/learn/addition', 'numpad-0', {}],
  ['analog clock to set', '/2/world/clock/analog', 'clock-confirm', {}, LONGEST_ANALOG_TIME],
  ['analog clock to read', '/2/world/clock/analog', 'numpad-0', TO_WORDS],
  ['digital clock to set', '/2/world/clock/digital', 'numpad-0', {}],
  ['digital clock to read', '/2/world/clock/digital', 'numpad-0', TO_WORDS],
  [
    'digital clock to read in hours and minutes',
    '/2/world/clock/digital',
    'numpad-0',
    { ...TO_WORDS, 'hrave-uceni:grade-2:world:clock-wording': 'minutes' },
  ],
];
for (const [width, height] of [
  [360, 740],
  [412, 915],
  [600, 900],
  [640, 360],
  [667, 375],
  [720, 450],
  [740, 360],
  [844, 390],
  [1280, 800],
] as const)
  for (const [name, url, last, storage, random] of GAMES)
    test(
      `${name} at ${width} × ${height}: nothing to scroll`,
      { tag: '@touch' },
      async ({ page }) => {
        await page.addInitScript((entries) => {
          for (const [key, value] of Object.entries(entries)) localStorage.setItem(key, value);
        }, storage);
        if (random !== undefined)
          await page.addInitScript((value) => {
            Math.random = () => value;
          }, random);
        await page.setViewportSize({ width, height });
        await page.goto(url);
        await expect(page.getByTestId(last)).toBeVisible();
        if (random !== undefined)
          await expect(page.getByTestId('clock-prompt-text')).toHaveText('tři čtvrtě na 10');
        const fits = await page.evaluate(() => {
          const area = document.querySelector<HTMLElement>('[data-testid="scroll-area"]');
          return {
            document: document.scrollingElement!.scrollHeight - innerHeight,
            area: area ? area.scrollHeight - area.clientHeight : 0,
          };
        });
        expect(fits.document, 'document').toBeLessThanOrEqual(0);
        expect(fits.area, 'scroll area').toBeLessThanOrEqual(0);
        // No control (nor the progress) past a side of the screen, not even in part.
        const outside = await page
          .locator('[data-testid="scroll-area"] button, [data-testid="game-progress"]')
          .evaluateAll((els) =>
            els
              .map((el) => ({ el, box: el.getBoundingClientRect() }))
              .filter(({ box }) => box.width > 0 && (box.left < 4 || box.right > innerWidth - 4))
              .map(({ el }) => el.getAttribute('data-testid') ?? el.textContent!.trim()),
          );
        expect(outside, 'controls outside the screen').toEqual([]);
      },
    );

// "Můj pokrok" (owner, 2026-12-14): everything in view on a laptop, the owl's button on a phone.
test.describe('"Můj pokrok"', () => {
  test.use({ storage: { ...LOGGED_IN, 'hrave-uceni:grade': '2' }, allowedErrors: ['/api/'] });
  for (const [width, height] of [
    [1280, 800],
    [360, 740],
  ] as const)
    test(`${width} × ${height}`, { tag: '@touch' }, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await fakeApi(page);
      await page.goto('/2/me');
      await expect(page.getByTestId('me-parent')).toBeAttached();
      await expect(page.getByTestId('me-suggest')).toBeInViewport({ ratio: 1 });
      const fits = await page.evaluate(() => {
        const area = document.querySelector<HTMLElement>('[data-testid="scroll-area"]');
        return {
          across: document.scrollingElement!.scrollWidth - innerWidth,
          document: document.scrollingElement!.scrollHeight - innerHeight,
          area: area ? area.scrollHeight - area.clientHeight : 0,
        };
      });
      expect(fits.across, 'sideways').toBeLessThanOrEqual(0);
      if (width >= 1000) {
        expect(fits.document, 'document').toBeLessThanOrEqual(0);
        expect(fits.area, 'scroll area').toBeLessThanOrEqual(0);
        await expect(page.getByTestId('me-parent')).toBeInViewport({ ratio: 1 });
      }
    });
});
