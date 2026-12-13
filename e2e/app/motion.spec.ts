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

test('the owl guide blinks and bobs, and stands still with reduced motion', async ({ page }) => {
  const owlMoving = () =>
    page
      .getByTestId('owl-guide')
      .evaluate(
        (el) => el.getAnimations({ subtree: true }).filter((a) => a.playState === 'running').length,
      );
  // Beside the grid on a wide screen: its box is the drawing, the wrapper has no height.
  const drawing = page.getByTestId('owl-guide').locator('svg');
  await page.goto('/1/math');
  await expect(drawing).toBeVisible();
  await expect.poll(owlMoving).toBe(0);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.reload();
  await expect(drawing).toBeVisible();
  await expect.poll(owlMoving).toBeGreaterThan(0);
});

test('the subject motif drifts slowly, and stands still with reduced motion', async ({ page }) => {
  const motif = page.getByTestId('subject-motif');
  const drift = () =>
    motif.evaluate((el) =>
      el.getAnimations().map((a) => ({
        state: a.playState,
        duration: (a.effect?.getTiming().duration as number) ?? 0,
      })),
    );
  await page.goto('/1/english');
  await expect(motif).toBeAttached();
  // Reduced motion (the tests' default): ended at once, one tile on, the same picture.
  await expect.poll(async () => (await drift()).filter((a) => a.state === 'running')).toEqual([]);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.reload();
  // The same speed on every tile: 90 s a 400 px tile, so 270 s for Math's 1200 px.
  const tile = Number(await motif.getAttribute('data-tile'));
  expect(tile).toBeGreaterThanOrEqual(1200);
  await expect
    .poll(drift)
    .toEqual([{ state: 'running', duration: Math.round(tile / (400 / 90)) * 1000 }]);
  await page.goto('/1/math');
  await expect(motif).toHaveAttribute('data-tile', '1200');
  await expect.poll(drift).toEqual([{ state: 'running', duration: 270_000 }]);
});

// English writes every word of the shown grade into its motif, as text in Baloo 2,
// none touching another (measured as drawn, the tile wrapping round).
for (const grade of ['1', '2']) {
  test(`the English motif of grade ${grade} has all its words and no others`, async ({
    page,
    request,
  }) => {
    const categories = (await (
      await request.get(`/content/grade-${grade}/english/words.json`)
    ).json()) as { words: { en: string }[] }[];
    const words = [...new Set(categories.flatMap((c) => c.words.map((w) => w.en)))].sort();
    await page.goto(`/${grade}/english`);
    const motif = page.getByTestId('subject-motif');
    await expect(motif.locator('text').first()).toBeAttached();
    await page.evaluate(() => document.fonts.ready);
    const drawn = await motif.evaluate((svg) => {
      const tile = Number(svg.getAttribute('data-tile'));
      return {
        tile,
        font: getComputedStyle(svg.querySelector('text')!).fontFamily,
        words: [...svg.querySelectorAll('text')].map((t) => ({
          text: t.textContent!,
          x: Number(t.getAttribute('x')),
          y: Number(t.getAttribute('y')),
          size: Number(t.getAttribute('font-size')),
          rotate: Number(t.getAttribute('transform')!.match(/rotate\((-?[\d.]+)/)![1]),
          width: t.getComputedTextLength(),
        })),
      };
    });
    expect(drawn.font).toContain('Baloo 2');
    expect([...new Set(drawn.words.map((w) => w.text))].sort()).toEqual(words);
    // One place per word on the tile (copies across an edge sit outside it).
    const placed = drawn.words.filter(
      (w) => w.x >= 0 && w.x <= drawn.tile && w.y >= 0 && w.y <= drawn.tile,
    );
    expect(placed.map((w) => w.text).sort()).toEqual(words);
    const box = (w: (typeof placed)[number]) => {
      const r = (Math.abs(w.rotate) * Math.PI) / 180;
      const [width, height] = [w.width + 4, w.size + 4];
      return [
        width * Math.cos(r) + height * Math.sin(r),
        width * Math.sin(r) + height * Math.cos(r),
      ];
    };
    const ring = (a: number, b: number) => {
      const d = Math.abs(a - b) % drawn.tile;
      return Math.min(d, drawn.tile - d);
    };
    for (let i = 0; i < placed.length; i++) {
      for (let j = i + 1; j < placed.length; j++) {
        const [a, b] = [placed[i], placed[j]];
        const [[aw, ah], [bw, bh]] = [box(a), box(b)];
        const apart = ring(a.x, b.x) >= (aw + bw) / 2 || ring(a.y, b.y) >= (ah + bh) / 2;
        expect(apart, `${a.text} / ${b.text}`).toBe(true);
      }
    }
  });
}

// Menus show the subject's pattern; games show the plain sky, so nothing
// distracts from the task (load data `play`, SubjectLayout).
test('menus have the motif, games and results the plain sky', async ({ page }) => {
  const motif = page.getByTestId('subject-motif');
  const pages: [string, number][] = [
    ['/1/english', 1],
    ['/1/english/unit1', 1],
    ['/1/english/unit1/quiz', 0],
    ['/1/english/unit1/results?correct=3&total=3&game=quiz', 0],
    ['/1/math', 1],
    ['/1/math/pyramids', 1],
    ['/1/math/pyramids/addition', 0],
    ['/1/math/learn', 1],
    ['/1/math/learn/addition', 0],
    ['/1/math/cauldron', 1],
    ['/1/math/cauldron/play', 0],
    ['/1/math/train/play', 0],
    ['/2/math/problems/play', 0],
    ['/2/world', 1],
    ['/2/world/clock', 1],
    ['/2/world/clock/analog', 0],
  ];
  for (const [url, count] of pages) {
    await page.goto(url);
    await expect(page.getByTestId('header-title')).toBeVisible();
    await expect(motif, url).toHaveCount(count);
  }
  // A client-side step from a menu into a game takes the motif away, and back again.
  await page.goto('/1/english/unit1');
  await expect(motif).toHaveCount(1);
  await page.getByRole('link', { name: /Kvíz/ }).click();
  await expect(page).toHaveURL(/\/quiz$/);
  await expect(motif).toHaveCount(0);
  await page.getByTestId('header-back').click();
  await expect(motif).toHaveCount(1);
});

// The waves are drawn over the motif (inside the shell, later, the same layer),
// so the motif fades out under them; outside a subject the root draws them.
test('the waves cover the motif, and there is one set of waves on every page', async ({ page }) => {
  await page.goto('/1/english');
  const waves = page.getByTestId('waves');
  await expect(waves).toHaveCount(1);
  const order = await page.evaluate(() => {
    const motif = document.querySelector('[data-testid="subject-motif"]')!;
    const waves = document.querySelector('[data-testid="waves"]')!;
    return {
      sameShell: motif.closest('.app') === waves.closest('.app'),
      after: !!(motif.compareDocumentPosition(waves) & Node.DOCUMENT_POSITION_FOLLOWING),
      z: [getComputedStyle(motif).zIndex, getComputedStyle(waves).zIndex],
      fill: getComputedStyle(waves.querySelector('.wave4')!).fill,
      opacity: getComputedStyle(waves.querySelector('.wave4')!).opacity,
    };
  });
  expect(order).toEqual({
    sameShell: true,
    after: true,
    z: ['-1', '-1'],
    fill: expect.stringMatching(/rgba\(.*, 0\.5\)/),
    opacity: '1',
  });
  // A game: no motif, the waves still there.
  await page.goto('/1/english/unit1/quiz');
  await expect(waves).toHaveCount(1);
  // The grade page and the picker: the root's waves.
  for (const url of ['/1', '/grades']) {
    await page.goto(url);
    await expect(waves).toHaveCount(1);
  }
  // Error pages, also under a subject (rendered without its shell): the root's waves.
  for (const url of ['/1/english/nope', '/nope']) {
    await page.goto(url);
    await expect(page.getByTestId('error-page')).toHaveAttribute('data-status', '404');
    await expect(waves).toHaveCount(1);
  }
});

test.describe('broken content', () => {
  test.use({ allowedErrors: ['could not be loaded', '/words.json'] });
  test('the 500 page has its waves', async ({ page }) => {
    await page.route('**/words.json', (route) => route.fulfill({ status: 500 }));
    await page.goto('/1/english');
    await expect(page.getByTestId('error-page')).toHaveAttribute('data-status', '500');
    await expect(page.getByTestId('waves')).toHaveCount(1);
  });
});

// One read-aloud look for every game (global.css .speaking): at night, with
// reduced motion (no pulse), the card being read shows the ring all the same.
test.describe('night, reduced motion: the card being read has its ring in every game', () => {
  test.use({ storage: { 'hrave-uceni:grade': '1', 'hrave-uceni:theme': 'night' } });
  test.beforeEach(async ({ page }) => {
    // Speech that never ends: files and Web Speech alike.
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
      const synth = window.speechSynthesis as unknown as { speak: (u: unknown) => void };
      if (synth) synth.speak = () => {};
    });
  });

  const GAMES: [string, string, string, string?][] = [
    // [name, url, what to tap, what is read (default: the tapped element)]
    ['Learn', '/1/english/unit1/learn', '[data-testid="learn-card"]'],
    ['Pexeso', '/1/english/unit1/pexeso', '[data-testid="pexeso-card"]', '.pexeso-card-back'],
    ['Quiz', '/1/english/unit1/quiz', '[data-testid="quiz-question"]'],
    ['True/False', '/1/english/unit1/truefalse', '[data-testid="truefalse-card"]'],
    ['Speech', '/1/english/unit1/speech', '[data-testid="speech-card"]'],
    ['Memory Chain', '/1/english/unit1/chain', '[data-testid="chain-memorize-card"]'],
    ['ReadAloud', '/1/math/cauldron', '[data-testid="story-read"]'],
    ['Clock', '/2/world/clock/digital', '[data-testid="clock-prompt"]'],
  ];
  for (const [name, url, tap, read] of GAMES)
    test(name, async ({ page }) => {
      await page.goto(url);
      const target = page.locator(tap).first();
      await expect(target).toBeVisible();
      // A game that reads its first card by itself is speaking already; a tap on
      // the card being read changes nothing.
      if (!/\bspeaking\b/.test((await target.getAttribute('class')) ?? '')) await target.click();
      const card = read ? target.locator(read) : target;
      await expect(card).toHaveClass(/\bspeaking\b/);
      const look = () =>
        card.evaluate((el) => {
          for (const a of el.getAnimations()) a.finish();
          const s = getComputedStyle(el);
          return {
            border: s.borderTopColor,
            shadow: s.boxShadow,
            running: el.getAnimations().filter((a) => a.playState === 'running').length,
          };
        });
      await expect.poll(look).toEqual({
        border: 'rgb(196, 181, 253)',
        shadow: expect.stringContaining('rgb(139, 132, 214)'),
        running: 0,
      });
    });
});

// The read-aloud pulse (.speaking) must not replay a card's entry: when the
// reading ends, nothing on the card starts again. With motion on, as the bug
// only shows when animations run.
test('a card read aloud does not animate in again when the reading ends', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/1/english/unit1/chain');
  const card = page.getByTestId('chain-memorize-card').first();
  await expect(card).toBeVisible();
  const running = () =>
    card.evaluate((el) => el.getAnimations().filter((a) => a.playState === 'running').length);
  // The card has slid in and stands still.
  await expect.poll(running).toBe(0);
  // Note what runs on the card the moment the reading ends, past the colours
  // easing back (getAnimations flushes the style, so a restarted animation is
  // there at once).
  await card.evaluate((el) => {
    const w = window as unknown as { afterRead?: string[] };
    let read = false;
    new MutationObserver(() => {
      const speaking = el.classList.contains('speaking');
      if (speaking) {
        el.getAnimations(); // style the speaking card, as a frame would
        read = true;
      } else if (read && !w.afterRead)
        w.afterRead = el
          .getAnimations()
          .filter((a) => a.playState === 'running' && !(a instanceof CSSTransition))
          .map((a) => (a instanceof CSSAnimation ? a.animationName : a.id));
    }).observe(el, { attributes: true, attributeFilter: ['class'] });
  });
  await card.click();
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { afterRead?: string[] }).afterRead))
    .toEqual([]);
});
