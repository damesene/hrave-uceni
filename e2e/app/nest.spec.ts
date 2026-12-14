import type { Page } from '@playwright/test';
import { ACORN_FORMS } from '../../src/lib/acorns';
import { plural } from '../../src/lib/czech';
import { deviceOffset, localDayAt } from '../../src/lib/economy/days';
import {
  DAILY_GAME_CAP,
  EARN,
  RECOLOR_PRICE,
  SPELL_GAMES_TODAY,
  SPELL_PRICE,
} from '../../src/lib/economy/numbers';
import type { WalletFile } from '../../src/lib/economy/wallet';
import { emptyNest, type NestState } from '../../src/lib/nest/state';
import {
  challengesAt,
  fakeApi,
  LOGGED_IN,
  PROFILE,
  PROGRESS,
  wallet,
  type FakeApi,
} from '../accounts-fake';
import { effectLog, expect, MINIMAL_SETTINGS, test } from '../fixtures';
import { answerQuiz, skipPause } from '../play';

/** An amount as the page reads it: the number and the noun (the acorn is a picture). */
const acornsText = (n: number) => plural(n, ACORN_FORMS);

/*
 * The owl's nest and the things for her on the account (accounts plan, A18, F6) against
 * the fake API: buying is one request each, wearing and placing ride with
 * the next results batch, colours and spells for the day, the acorns a game
 * brings on its done screen, the day's challenges, the dressed owl on the
 * menus. Logged out there is no nest and no request.
 */

const DAY = 24 * 60 * 60 * 1000;
const START = new Date(2026, 11, 9, 12).getTime();

test.use({ storage: LOGGED_IN, allowedErrors: ['/api/'] });

/** A nest that owns `owned` on top of the starters (and anything else). */
const nest = (
  owned: string[] = [],
  {
    worn = {},
    ...over
  }: Omit<Partial<NestState>, 'worn'> & { worn?: Partial<NestState['worn']> } = {},
): NestState => {
  const base = emptyNest();
  return { ...base, owned: [...base.owned, ...owned], worn: { ...base.worn, ...worn }, ...over };
};

/** The fake API with a wallet of `acorns` (and the rest), at the page clock's time. */
async function open(page: Page, over: Partial<WalletFile> = {}, at = START): Promise<FakeApi> {
  await page.clock.install({ time: at });
  const api = await fakeApi(page, {}, PROGRESS, PROFILE, {
    wallet: wallet({ acorns: 100, ...over }),
    now: () => at,
  });
  return api;
}

/** The nest with the things for the owl open (a tap away, as on every screen). */
async function goNest(page: Page, query = '') {
  await page.goto(`/1/me/nest${query}`);
  const open = page.getByTestId('nest-open-things');
  if (!query.includes('tab=') && !query.includes('item=')) await open.click();
  await expect(page.getByTestId('nest-things')).toBeVisible();
}

const owl = (page: Page) => page.getByTestId('nest-owl').getByTestId('owl-guide');
const shopCalls = (api: FakeApi) => api.calls().filter((c) => c === 'POST /api/shop');

/** The first day from `from` on whose "play" challenge is (or is not) `game`. */
function dayWhere(match: (game: string | undefined) => boolean, from = START): number {
  for (let d = 0; d < 120; d++) {
    const at = from + d * DAY;
    if (match(challengesAt(at)[0].game)) return at;
  }
  throw new Error('no such day');
}

test.describe('nest', () => {
  test.describe('logged out', () => {
    test.use({ storage: MINIMAL_SETTINGS });
    test('no nest: the grade, no request', async ({ page }) => {
      const api = await fakeApi(page);
      await page.goto('/1/me/nest');
      await expect(page).toHaveURL('/1');
      expect(api.calls()).toEqual([]);
      // The plain owl on a menu.
      await page.goto('/1/english');
      await expect(page.getByTestId('owl-guide').locator('[data-slot="neck"]')).toHaveCount(0);
    });
  });

  test('every tab, every card; the balance from the account', async ({ page }) => {
    const api = await open(page);
    await goNest(page);
    await expect(page.getByTestId('header-balance')).toHaveText('100 žaludů');
    // The drawn acorn, never the chestnut emoji (owner).
    await expect(page.getByTestId('header-balance').locator('svg.acorn')).toBeVisible();
    await expect(page.getByTestId('nest-scene')).toHaveAttribute('data-home', 'home-nest');
    await expect(owl(page).locator('[data-slot="bubble"]')).toHaveCount(1);
    for (const tab of ['wear', 'decor', 'home', 'sky', 'tricks', 'bubbles', 'food']) {
      await page.getByTestId(`nest-tab-${tab}`).click();
      await expect(page.getByTestId(`nest-tab-${tab}`)).toHaveAttribute('aria-selected', 'true');
      await expect(page.getByTestId('nest-items').locator('li').first()).toBeVisible();
    }
    // The app start's progress, nothing for the nest.
    expect(api.calls()).toEqual(['GET /api/progress']);
  });

  test(
    'buy with a confirm step (one request), wear, take off for free',
    { tag: '@touch' },
    async ({ page }) => {
      const api = await open(page);
      await goNest(page);
      const card = page.getByTestId('nest-item-bow');
      await expect(page.getByTestId('nest-price-bow')).toHaveText('5 žaludů');
      await card.getByTestId('nest-buy-bow').click();
      const dialog = page.getByTestId('nest-confirm');
      await expect(dialog).toContainText('Získat mašli za 5 žaludů?');
      await dialog.getByTestId('nest-yes').click();
      await expect(dialog).toBeHidden();
      await expect(page.getByTestId('header-balance')).toHaveText('95 žaludů');
      await expect(page.getByTestId('nest-message')).toHaveText('Hurá, je tvoje! 🎉');
      await expect(card).toHaveAttribute('data-state', 'used');
      await expect(owl(page).locator('[data-slot="neck"]')).toHaveCount(1);
      expect(shopCalls(api)).toHaveLength(1);
      expect(api.wallet().acorns).toBe(95);

      // Taking off is free: shown at once, no request of its own.
      await card.getByTestId('nest-use-bow').click();
      await expect(card).toHaveAttribute('data-state', 'owned');
      await expect(owl(page).locator('[data-slot="neck"]')).toHaveCount(0);
      await expect(page.getByTestId('header-balance')).toHaveText('95 žaludů');
      expect(api.calls()).toEqual(['GET /api/progress', 'POST /api/shop']);

      // It rides with the next results batch (here the one the next start sends).
      await page.reload();
      await page.getByTestId('nest-open-things').click();
      await expect(page.getByTestId('nest-item-bow')).toHaveAttribute('data-state', 'owned');
      await expect.poll(() => api.wallet().nest.worn.neck ?? null).toBeNull();
      await expect(owl(page).locator('[data-slot="neck"]')).toHaveCount(0);
    },
  );

  test('the ✕ buys nothing; the confirm is the shared dialog under the header', async ({
    page,
  }) => {
    const api = await open(page);
    await goNest(page);
    for (const [w, h] of [
      [360, 740],
      [1280, 800],
    ] as const) {
      await page.setViewportSize({ width: w, height: h });
      await page.getByTestId('nest-buy-beanie').click();
      const dialog = page.getByTestId('nest-confirm');
      await expect(dialog).toBeVisible();
      const box = (await dialog.boundingBox())!;
      const header = (await page.locator('header.sticky-header').boundingBox())!;
      expect(box.y, `${w}`).toBeGreaterThanOrEqual(header.y + header.height);
      expect(box.y + box.height, `${w}`).toBeLessThanOrEqual(h);
      expect(Math.abs(box.x + box.width / 2 - w / 2), `${w}`).toBeLessThanOrEqual(2);
      // One width for every dialog, the world's too.
      expect(box.width, `${w}`).toBe(Math.min(w - 24, 420));
      // One action, no "Ne": the ✕ in the top right corner is the way out.
      await expect(dialog.getByRole('button')).toHaveText(['Získat', '✕']);
      const x = page.getByTestId('nest-close');
      await expect(x).toHaveAccessibleName('Zavřít');
      const xb = (await x.boundingBox())!;
      expect(xb.width, `${w}`).toBeGreaterThanOrEqual(44);
      expect(box.x + box.width - (xb.x + xb.width), `${w}`).toBeLessThanOrEqual(16);
      expect(xb.y - box.y, `${w}`).toBeLessThanOrEqual(16);
      await x.click();
      await expect(dialog).toBeHidden();
    }
    await expect(page.getByTestId('header-balance')).toHaveText('100 žaludů');
    await expect(page.getByTestId('nest-item-beanie')).toHaveAttribute('data-state', 'buy');
    expect(shopCalls(api)).toEqual([]);
  });

  test('a locked item says what unlocks it, calmly', async ({ page }) => {
    await open(page);
    await goNest(page);
    const card = page.getByTestId('nest-item-wizard-hat');
    await expect(card).toHaveAttribute('data-state', 'locked');
    await expect(page.getByTestId('nest-locked-wizard-hat')).toHaveText(
      '🔒 Odemkne se, až budeš umět 30 slovíček',
    );
    await expect(card.getByRole('button')).toHaveCount(0);
    await expect(page.getByTestId('nest-price-wizard-hat')).toHaveText('45 žaludů');
    // Homes by album stickers.
    await page.getByTestId('nest-tab-home').click();
    await expect(page.getByTestId('nest-locked-home-hollow')).toHaveText(
      '🔒 Odemkne se, až budeš mít 10 nálepek v albu',
    );
  });

  test('not enough: how many to collect, in the calm text colour', async ({ page }) => {
    await open(page, { acorns: 3 });
    await goNest(page);
    const note = page.getByTestId('nest-short-bow');
    await expect(note).toHaveText('Ještě nasbírej 2 žaludy');
    await expect(page.getByTestId('nest-buy-bow')).toHaveCount(0);
    const [color, muted] = await note.evaluate((el) => {
      const p = document.createElement('span');
      p.style.color = 'var(--text-light)';
      el.append(p);
      const c = getComputedStyle(p).color;
      p.remove();
      return [getComputedStyle(el).color, c];
    });
    expect(color).toBe(muted);
    await expect(page.locator('[data-kind="wrong"]')).toHaveCount(0);
    // Food is still in reach.
    await page.getByTestId('nest-tab-food').click();
    await expect(page.getByTestId('nest-buy-food-berries')).toBeVisible();
  });

  test('a new home changes the scene; things go into the nest', async ({ page }) => {
    await open(page);
    await goNest(page);
    await page.getByTestId('nest-tab-home').click();
    await page.getByTestId('nest-buy-home-cosy').click();
    await page.getByTestId('nest-yes').click();
    await expect(page.getByTestId('nest-scene')).toHaveAttribute('data-home', 'home-cosy');
    await page.getByTestId('nest-use-home-nest').click();
    await expect(page.getByTestId('nest-scene')).toHaveAttribute('data-home', 'home-nest');

    await page.getByTestId('nest-tab-decor').click();
    await page.getByTestId('nest-buy-flower-pot').click();
    await page.getByTestId('nest-yes').click();
    const pot = page.getByTestId('nest-scene').locator('[data-item="flower-pot"]');
    await expect(pot).toHaveCount(1);
    await page.getByTestId('nest-use-flower-pot').click();
    await expect(pot).toHaveCount(0);
  });

  test(
    'recolouring: six colours, one acorn each, on the owl',
    { tag: '@touch' },
    async ({ page }) => {
      const api = await open(page, { acorns: 2, nest: nest(['bow'], { worn: { neck: 'bow' } }) });
      await goNest(page);
      await page.getByTestId('nest-paint-bow').click();
      const palette = page.getByTestId('nest-palette');
      await expect(palette).toContainText(
        `Přebarvit: každá změna stojí ${acornsText(RECOLOR_PRICE)}`,
      );
      await expect(palette.locator('[data-testid^="nest-hue-"]')).toHaveCount(6);
      await expect(page.getByTestId('nest-hue-0')).toHaveAttribute('aria-pressed', 'true');
      await page.getByTestId('nest-hue-2').click();
      await expect(page.getByTestId('nest-hue-2')).toHaveAttribute('aria-pressed', 'true');
      await expect(page.getByTestId('header-balance')).toHaveText('1 žalud');
      expect(shopCalls(api)).toHaveLength(1);
      expect(api.wallet().nest.colors).toEqual({ bow: 2 });
      await page.getByTestId('nest-palette-close').click();
      await expect(owl(page).locator('[data-slot="neck"]')).toHaveAttribute('data-hue', '2');
      await expect(
        page.getByTestId('nest-item-bow').locator('[data-picture="bow"]'),
      ).toHaveAttribute('data-hue', '2');
    },
  );

  test('a spell for the day: until local midnight, still with reduced motion', async ({ page }) => {
    const evening = new Date(2026, 11, 9, 23, 50).getTime();
    // Two games finished today open the spells (SPELL_GAMES_TODAY).
    const played = { '2026-12-09': { g: 4, c: [], f: SPELL_GAMES_TODAY } };
    const api = await open(page, { days: played }, evening);
    await goNest(page);
    await page.getByTestId('nest-tab-sky').click();
    await page.getByTestId('nest-cast-fireworks').click();
    await expect(page.getByTestId('nest-confirm')).toContainText(
      `Zakouzlit ohňostroj za ${acornsText(SPELL_PRICE)}?`,
    );
    await page.getByTestId('nest-yes').click();
    await expect(page.getByTestId('nest-message')).toHaveText('Kouzlo platí do půlnoci ✨');
    await expect(page.getByTestId('header-balance')).toHaveText(acornsText(100 - SPELL_PRICE));
    const spells = page.getByTestId('nest-spells');
    await expect(spells).toHaveAttribute('data-spells', 'fireworks');
    // Drawn by the shared sky renderer: its bursts over the nest, clear of the owl.
    const bursts = spells.locator('[data-sky-piece="burst"]');
    expect(await bursts.count()).toBeGreaterThan(1);
    const owl = (await page.getByTestId('nest-owl').boundingBox())!;
    for (const b of await Promise.all((await bursts.all()).map((x) => x.boundingBox())))
      expect(
        b!.x + b!.width <= owl.x + 1 ||
          b!.x >= owl.x + owl.width - 1 ||
          b!.y + b!.height <= owl.y + 1,
      ).toBe(true);
    await expect(page.getByTestId('nest-spell-fireworks')).toHaveAttribute('data-state', 'used');
    expect(shopCalls(api)).toHaveLength(1);
    // One spell at a time: the active one is not offered, another asks to swap.
    await expect(page.getByTestId('nest-spell-fireworks')).toContainText('Kouzlí do půlnoci');
    await expect(page.getByTestId('nest-cast-fireworks')).toHaveCount(0);
    await page.getByTestId('nest-cast-bubbles').click();
    await expect(page.getByTestId('nest-confirm-spell')).toHaveText(
      `Teď kouzlí ohňostroj. Vyměnit ho za bubliny za ${acornsText(SPELL_PRICE)}?`,
    );
    await page.getByTestId('nest-close').click();
    await expect(spells).toHaveAttribute('data-spells', 'fireworks');
    expect(shopCalls(api)).toHaveLength(1);
    // Reduced motion: every part of it ends at once on the same picture.
    const [count, duration] = await spells
      .locator('.move')
      .first()
      .evaluate((el) => {
        const s = getComputedStyle(el);
        return [s.animationIterationCount, parseFloat(s.animationDuration)];
      });
    expect(count).toBe('1');
    expect(duration).toBeLessThan(0.001);

    await page.getByTestId('nest-cast-bubbles').click();
    await page.getByTestId('nest-yes').click();
    await expect(spells).toHaveAttribute('data-spells', 'bubbles');
    await expect(page.getByTestId('nest-spell-fireworks')).toHaveAttribute('data-state', 'buy');
    await expect(page.getByTestId('header-balance')).toHaveText(acornsText(100 - 2 * SPELL_PRICE));
    expect(shopCalls(api)).toHaveLength(2);

    // Past midnight it is gone, and can be cast again.
    await page.clock.runFor(15 * 60 * 1000);
    await expect(spells).toHaveCount(0);
    // A new day: locked again until its games.
    await expect(page.getByTestId('nest-spell-bubbles')).toHaveAttribute('data-state', 'locked');
  });

  test('spells open after two games today: locked before, in child words', async ({ page }) => {
    const noon = new Date(2026, 11, 9, 12, 0).getTime();
    const api = await open(page, { days: { '2026-12-09': { g: 2, c: [], f: 1 } } }, noon);
    await goNest(page);
    await page.getByTestId('nest-tab-sky').click();
    const card = page.getByTestId('nest-spell-fireworks');
    await expect(card).toHaveAttribute('data-state', 'locked');
    await expect(page.getByTestId('nest-spell-locked-fireworks')).toHaveText(
      `🔒 Kouzlit jde po ${SPELL_GAMES_TODAY} hrách dnes (zbývá 1)`,
    );
    await expect(page.getByTestId('nest-cast-fireworks')).toHaveCount(0);
    expect(shopCalls(api)).toHaveLength(0);
  });

  test('tricks: tapping the owl, each a show with its sound; a new one plays twice', async ({
    page,
  }) => {
    await open(page);
    await goNest(page);
    await page.getByTestId('nest-owl').click();
    await expect(owl(page)).toHaveAttribute('data-play', 'wave');
    // The show: particles and a shout around her, her pose (reduced motion: still).
    const show = page.getByTestId('trick-show');
    await expect(show).toHaveAttribute('data-particle', 'hearts');
    await expect(show.getByTestId('trick-shout')).toHaveAttribute('data-words', 'Hurá!');
    await expect(owl(page)).toHaveAttribute('data-mouth', 'open');
    await expect.poll(() => effectLog(page)).toEqual(['cheer']);
    // Nothing more by itself: the show ends after its time.
    await skipPause(page, 2000);
    await expect(show).toHaveCount(0);
    expect(await effectLog(page)).toEqual(['cheer']);

    await page.getByTestId('nest-tab-tricks').click();
    await page.getByTestId('nest-buy-trick-hoot').click();
    await page.getByTestId('nest-yes').click();
    await expect(owl(page)).toHaveAttribute('data-play', 'hoot');
    await expect(show).toHaveAttribute('data-particle', 'rings');
    await expect.poll(() => effectLog(page)).toEqual(['cheer', 'hoot']);
    // Twice, as it is new; then over.
    await skipPause(page, 1900);
    await expect.poll(() => effectLog(page)).toEqual(['cheer', 'hoot', 'hoot']);
    await skipPause(page, 2000);
    await expect(show).toHaveCount(0);
    // Room for it: active at once, played in turn.
    await expect(page.getByTestId('nest-item-trick-hoot')).toHaveAttribute('data-state', 'used');
    await expect(page.getByTestId('nest-swap')).toBeHidden();
    await page.getByTestId('nest-owl').click();
    await expect(owl(page)).toHaveAttribute('data-play', 'wave');
    await page.getByTestId('nest-owl').click();
    await expect(owl(page)).toHaveAttribute('data-play', 'hoot');
  });

  test('reduced motion: the trick stands still, pose and particles in place', async ({ page }) => {
    await open(page);
    await goNest(page);
    await page.getByTestId('nest-owl').click();
    const particle = page.getByTestId('trick-show').locator('.particle').first();
    await expect(particle).toBeVisible();
    const [name, transform, opacity] = await particle.evaluate((el) => {
      const s = getComputedStyle(el);
      return [s.animationName, s.transform, s.opacity];
    });
    expect(name).toBe('none');
    expect(transform).not.toBe('none');
    expect(opacity).toBe('1');
    await expect(owl(page).locator('[data-wing]').first()).toHaveAttribute('data-wing', 'raise');
  });

  test('at most three active tricks: swapping is free, a fourth asks', async ({ page }) => {
    const api = await open(page, {
      nest: nest(['trick-wink', 'trick-dance'], { tricks: ['trick-wave', 'trick-wink'] }),
    });
    await goNest(page);
    await page.getByTestId('nest-tab-tricks').click();
    const note = page.getByTestId('nest-tricks-note');
    await expect(note).toHaveAttribute('data-active', '2');
    // Three slots: the two on, one free place.
    await expect(page.getByTestId('nest-slot-0')).toHaveAttribute('data-trick', 'trick-wave');
    await expect(page.getByTestId('nest-slot-1')).toHaveAttribute('data-trick', 'trick-wink');
    await expect(page.getByTestId('nest-slot-2')).toHaveAttribute('data-trick', '');
    await expect(page.getByTestId('nest-slot-2')).toHaveText('volné místo');
    const card = (id: string) => page.getByTestId(`nest-item-${id}`);
    await expect(card('trick-dance')).toHaveAttribute('data-state', 'owned');
    // Switching on and off: free, no request.
    await card('trick-dance').getByTestId('nest-use-trick-dance').click();
    await expect(note).toHaveAttribute('data-active', '3');
    await card('trick-wave').getByTestId('nest-use-trick-wave').click();
    await expect(card('trick-wave')).toHaveAttribute('data-state', 'owned');
    await card('trick-wave').getByTestId('nest-use-trick-wave').click();
    // Three on: switching a fourth asks which one it replaces.
    await expect(note).toHaveAttribute('data-active', '3');
    expect(shopCalls(api)).toHaveLength(0);

    // Buying a fourth asks too; "Nechat neaktivní" keeps it aside.
    await card('trick-hoot').getByTestId('nest-buy-trick-hoot').click();
    await page.getByTestId('nest-yes').click();
    const swap = page.getByTestId('nest-swap');
    await expect(swap).toBeVisible();
    await expect(swap.getByRole('button', { name: 'Vyměnit' })).toHaveCount(3);
    await swap.getByTestId('nest-swap-keep').click();
    await expect(swap).toBeHidden();
    await expect(card('trick-hoot')).toHaveAttribute('data-state', 'owned');
    await expect(note).toHaveAttribute('data-active', '3');

    // Switched on later, in place of the wink.
    await card('trick-hoot').getByTestId('nest-use-trick-hoot').click();
    await expect(swap).toBeVisible();
    await swap.getByTestId('nest-swap-trick-wink').click();
    await expect(card('trick-hoot')).toHaveAttribute('data-state', 'used');
    await expect(card('trick-wink')).toHaveAttribute('data-state', 'owned');
    expect(shopCalls(api)).toHaveLength(1);

    // Tapping plays the active ones in turn, the hoot in the wink's place.
    for (const trick of ['hoot', 'dance', 'wave', 'hoot']) {
      await page.getByTestId('nest-owl').click();
      await expect(owl(page)).toHaveAttribute('data-play', trick);
    }

    // The choice rides with the next results batch (the one the next start sends).
    await page.reload();
    await expect
      .poll(() => api.wallet().nest.tricks)
      .toEqual(['trick-hoot', 'trick-dance', 'trick-wave']);
  });

  test(
    'the things open with a tap; after getting one the scene is in view, its verbs, never "Koupit"',
    { tag: '@touch' },
    async ({ page }) => {
      await open(page);
      await page.setViewportSize({ width: 360, height: 740 });
      await page.goto('/1/me/nest');
      await expect(page.getByTestId('nest-things')).toHaveCount(0);
      await expect(page.getByTestId('nest-world')).toHaveAttribute(
        'href',
        '/1/me/garden?place=nest',
      );
      const scrolled = () =>
        page.evaluate(
          () =>
            scrollY +
            (document.querySelector<HTMLElement>('[data-testid="scroll-area"]')?.scrollTop ?? 0),
        );
      const before = await scrolled();
      await page.getByTestId('nest-open-things').click();
      const things = page.getByTestId('nest-things');
      await expect(things).toBeAttached();
      // The view stays on the owl: opening the things never scrolls.
      await skipPause(page);
      expect(await scrolled()).toBe(before);
      await expect(page.getByTestId('nest-scene')).toBeInViewport({ ratio: 0.9 });
      await things.scrollIntoViewIfNeeded();
      await expect(things).toBeVisible();
      await expect(page.locator('body')).not.toContainText(/Koupit|koupeno|[Oo]bchod/);
      await page.getByTestId('nest-buy-bow').scrollIntoViewIfNeeded();
      await page.getByTestId('nest-buy-bow').click();
      await expect(page.getByTestId('nest-confirm')).toContainText('Získat mašli');
      await page.getByTestId('nest-yes').click();
      await expect(page.getByTestId('nest-message')).toHaveText('Hurá, je tvoje! 🎉');
      // The bow is seen on the owl: the scene comes back into view.
      await expect(page.getByTestId('nest-scene')).toBeInViewport();
      await expect(page.getByTestId('nest-use-bow')).toHaveText('Sundat');
    },
  );

  test('buying a fourth trick can take the place of an active one', async ({ page }) => {
    const api = await open(page, {
      nest: nest(['trick-wink', 'trick-dance'], {
        tricks: ['trick-wave', 'trick-wink', 'trick-dance'],
      }),
    });
    await goNest(page);
    await page.getByTestId('nest-tab-tricks').click();
    await page.getByTestId('nest-buy-trick-hoot').click();
    await page.getByTestId('nest-yes').click();
    await page.getByTestId('nest-swap').getByTestId('nest-swap-trick-wave').click();
    await expect(page.getByTestId('nest-item-trick-hoot')).toHaveAttribute('data-state', 'used');
    await expect(page.getByTestId('nest-item-trick-wave')).toHaveAttribute('data-state', 'owned');
    await page.reload();
    await expect
      .poll(() => api.wallet().nest.tricks)
      .toEqual(['trick-hoot', 'trick-wink', 'trick-dance']);
  });

  test(
    'both eyes stay after a wink and scrolling the shop away and back',
    { tag: '@touch' },
    async ({ page, hasTouch }) => {
      await open(page, {
        nest: nest(['glasses', 'trick-wink'], {
          worn: { eyes: 'glasses' },
          tricks: ['trick-wave', 'trick-wink'],
        }),
      });
      await goNest(page);
      const scene = page.getByTestId('nest-owl');
      // Wave, then wink (the tricks in turn).
      for (const trick of ['wave', 'wink']) {
        await (hasTouch ? scene.tap() : scene.click());
        await expect(owl(page)).toHaveAttribute('data-play', trick);
      }
      // The shop scrolls up past the owl and back down to it, twice (the wheel: a
      // synthetic touch fling does not scroll headless Chromium).
      // With a mouse the content area under the header scrolls, on a phone the page.
      const scrolled = () =>
        page.evaluate(
          () =>
            scrollY +
            (document.querySelector<HTMLElement>('[data-testid="scroll-area"]')?.scrollTop ?? 0),
        );
      for (let i = 0; i < 2; i++) {
        await page.mouse.move(180, 400);
        await page.mouse.wheel(0, 1500);
        await expect.poll(scrolled).toBeGreaterThan(300);
        await page.mouse.wheel(0, -3000);
        await expect.poll(scrolled).toBe(0);
      }
      for (const side of ['l', 'r']) {
        const eye = owl(page).locator(`.owl-eye-${side}`);
        await expect(eye).toBeVisible();
        const box = (await eye.boundingBox())!;
        expect(box.width, side).toBeGreaterThan(10);
        expect(box.height, side).toBeGreaterThan(10);
        // The open eye: its white drawn, no lid over it.
        await expect(eye.locator('circle').first()).toBeVisible();
        await expect(eye.locator('.owl-lid')).toBeHidden();
      }
    },
  );

  test('feeding: "Mňam, děkuju!", full, and again when full', async ({ page }) => {
    await open(page);
    await goNest(page);
    await expect(page.getByTestId('nest-fullness')).toHaveAttribute('data-fullness', 'content');
    await page.getByTestId('nest-tab-food').click();
    await page.getByTestId('nest-buy-food-apple').click();
    await expect(page.getByTestId('nest-confirm')).toContainText('Dát sově jablíčko za 1 žalud?');
    await page.getByTestId('nest-yes').click();
    await expect(page.getByTestId('nest-message')).toHaveText('Mňam, děkuju!');
    await expect(owl(page)).toHaveAttribute('data-play', 'eat');
    await expect(page.getByTestId('nest-fullness')).toHaveText('Sova je najedená 😊');
    await skipPause(page);
    await expect(owl(page).locator('[data-slot="hand"]')).toHaveCount(0);
    await page.getByTestId('nest-buy-food-apple').click();
    await page.getByTestId('nest-yes').click();
    await expect(page.getByTestId('header-balance')).toHaveText('98 žaludů');
  });

  test('the dressed owl on the menus and "Můj pokrok", in its colour', async ({ page }) => {
    const api = await open(page, {
      nest: nest(['bow'], { worn: { neck: 'bow' }, colors: { bow: 4 } }),
    });
    for (const path of ['/1', '/grades', '/1/english', '/1/math', '/1/me']) {
      await page.goto(path);
      const neck = page.getByTestId('owl-guide').first().locator('[data-slot="neck"]');
      await expect(neck).toHaveAttribute('data-hue', '4');
    }
    // Each a reload here (an app start): the progress each time, nothing more.
    expect(api.calls()).toEqual(Array(5).fill('GET /api/progress'));
    // "Můj pokrok": the balance in the header; the nest only through the world (no tile).
    await expect(page.getByTestId('header-balance')).toHaveAttribute('data-balance', '100');
    await expect(page.locator('[data-testid="me"] a[href="/1/me/nest"]')).toHaveCount(0);
  });

  test(
    'a game brings acorns; its challenge is paid and shown',
    { tag: '@touch' },
    async ({ page }) => {
      const at = dayWhere((game) => game === 'english:quiz');
      const api = await open(page, { acorns: 0 }, at);
      await page.goto('/1/me');
      const play = page.locator('[data-challenge="play:english:quiz"]');
      await expect(play).toHaveAttribute('data-done', 'false');
      await expect(page.getByTestId('me-stamps').locator('[data-challenge]')).toHaveCount(3);
      // Never a zero on the page: a challenge not begun says what it pays.
      await expect(page.getByTestId('header-balance')).toHaveAttribute('data-balance', '0');
      await expect(page.getByTestId('me')).not.toContainText(/\b0\b/);
      // Today's game is the owl's suggestion, with what its stamp pays.
      await expect(page.getByTestId('me-suggest')).toHaveAttribute('data-kind', 'challenge');
      await expect(page.getByTestId('me-suggest')).toContainText(`+${acornsText(EARN.challenge)}`);

      await page.goto('/1/english/unit1/quiz');
      await answerQuiz(page, 3, { wrong: [2] });
      await expect(page).toHaveURL(/results/);
      // Finished, good (2 stars), the challenge.
      const earned = EARN.finished + EARN.good + EARN.challenge;
      await expect(page.getByTestId('done-acorns')).toHaveText(`+${acornsText(earned)}`);
      await expect.poll(() => api.wallet().acorns).toBe(earned);
      expect(shopCalls(api)).toEqual([]);

      await page.getByTestId('done-home').click();
      await page.goto('/1/me');
      await expect(play).toHaveAttribute('data-done', 'true');
      await expect(play).toContainText(`+${acornsText(EARN.challenge)}`);
      await expect(page.getByTestId('header-balance')).toHaveAttribute(
        'data-balance',
        String(earned),
      );
      await expect(page.getByTestId('me-suggest')).not.toHaveAttribute('data-kind', 'challenge');
    },
  );

  test('the daily cap: a calm line, the game still counts', async ({ page }) => {
    const at = dayWhere((game) => game !== 'english:quiz');
    const day = localDayAt(at, deviceOffset(new Date(at)));
    await open(page, { acorns: 20, days: { [day]: { g: DAILY_GAME_CAP, c: [] } } }, at);
    await page.goto('/1/english/unit1/quiz');
    await answerQuiz(page, 3, { wrong: [2] });
    await expect(page).toHaveURL(/results/);
    await expect(page.getByTestId('done-acorns')).toHaveText(
      'Dnes už máš všechny žaludy, zítra další',
    );
    await expect(page.getByTestId('done-acorns')).toHaveAttribute('data-capped', 'true');
  });

  for (const [width, height] of [
    [360, 740],
    [844, 390],
    [1280, 800],
  ])
    test(
      `fits ${width} × ${height}: no sideways scroll, 48px controls`,
      { tag: '@touch' },
      async ({ page }) => {
        await page.setViewportSize({ width, height });
        await open(page, { nest: nest(['bow']) });
        for (const path of ['/1/me/nest', '/1/me']) {
          await page.goto(path);
          await expect(page.getByTestId(path === '/1/me' ? 'me-hero' : 'nest-scene')).toBeVisible();
          expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(
            0,
          );
        }
        await goNest(page);
        const box = (await page.getByTestId('nest-scene').boundingBox())!;
        expect(box.y + box.height).toBeLessThanOrEqual(height);
        for (const control of await page
          .locator(
            '[data-testid^="nest-tab-"], [data-testid^="nest-buy-"], [data-testid^="nest-paint-"], [data-testid="nest-owl"]',
          )
          .all())
          expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(48);
        await page.getByTestId('nest-paint-bow').click();
        for (const swatch of await page.locator('[data-testid^="nest-hue-"]').all())
          expect((await swatch.boundingBox())!.height).toBeGreaterThanOrEqual(48);
      },
    );
});
