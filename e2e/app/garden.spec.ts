import type { Locator, Page } from '@playwright/test';
import { emptyGarden, type GardenState, type Plant } from '../../src/lib/garden/garden';
import { emptyNest } from '../../src/lib/nest/state';
import { DONE_TEXT } from '../../src/lib/nest/verbs';
import { emptyWishes } from '../../src/lib/nest/wishes';
import { animalsOf, gardenOf, THINGS_PART, thingsOf, WISHES } from '../../src/lib/economy/yard';
import { THING_IDS, THINGS } from '../../src/lib/world/things';
import { TAME_VISITS } from '../../src/lib/economy/numbers';
import type { WalletFile } from '../../src/lib/economy/wallet';
import { fakeApi, LOGGED_IN, PROFILE, PROGRESS, wallet, type FakeApi } from '../accounts-fake';
import { ARRIVAL_TRICK_GAP_MS, TRICK_MS } from '../../src/lib/nest/tricks';
import { effectLog, expect, test } from '../fixtures';
import { answerQuiz, expectRound, skipPause } from '../play';

/**
 * The owl's world (docs/plans/accounts.md, "The owl's world") against the
 * fake API: the beds with their cans and baskets, the feeding places, the
 * animals that are tamed by visits, the friends' wishes, the signposts. All of
 * it lives in the account's wallet. Sowing, a column, an area, food and gifts
 * are one request each (POST /api/shop); pouring, moving, pulling out, picking
 * and giving from the basket ride with the next results batch; just looking
 * asks nothing beyond the app start. Games bring sunshine, weeds, visitors and
 * wishes through the same ledger lines as on the API.
 */

test.use({ allowedErrors: ['/api/'] });

/** Wednesday 9 December 2026, noon (local time). */
const NOON = new Date(2026, 11, 9, 12).getTime();
const at = (month: number, day: number) => new Date(2026, month - 1, day, 10).toISOString();
const item = (l: number, t = at(12, 8)) => ({ l, r: 2, w: 2, t });

const STORED = {
  ...PROGRESS,
  items: {
    'en:pen:cs-en': item(1),
    'en:bag:en-cs': item(4, at(11, 1)),
    'en:pencil:cs-en': item(2),
    'en:book:cs-en': item(4),
    'en:chair:cs-en': item(2),
    'en:desk:cs-en': item(1),
    'math:3+4': item(1),
    'math:7-2': item(2),
    'math:9-5': item(4),
    'math:6+2': item(1),
    'math:8-3': item(3),
    'math:5+5': item(2),
  },
  best: {},
  recent: [] as object[],
};
/** Only math played: every weed is a Příklady question (weeds ask what was played). */
const MATH_KNOWN = {
  ...STORED,
  items: Object.fromEntries(Object.entries(STORED.items).filter(([k]) => k.startsWith('math:'))),
};

const plant = (seed: string, col: number, row: number, more: Partial<Plant> = {}): Plant => ({
  seed,
  col,
  row,
  growth: 0,
  produce: 0,
  cared: false,
  ...more,
});
const strawberry = plant('strawberry', 0, 0);
const BED = 'flowerbed';

/**
 * The pieces of a sky effect in its world layer (centres relative to the
 * layer, which covers the world, by column of places): more than one block's worth, spread
 * over the whole sky, and no column a copy of another (the sky is laid out
 * once over the whole world, not a block repeated per place).
 */
async function expectSpread(layer: Locator, pieces: Locator) {
  expect(await pieces.count()).toBeGreaterThan(3);
  const world = (await layer.boundingBox())!;
  const centres = await Promise.all(
    (await pieces.all()).map(async (p) => {
      const b = (await p.boundingBox())!;
      return { x: (b.x + b.width / 2 - world.x) / world.width, y: b.y + b.height / 2 - world.y };
    }),
  );
  const cols = [0, 1, 2].map((c) =>
    centres
      .filter((p) => p.x >= c / 3 && p.x < (c + 1) / 3)
      .map((p) => `${Math.round((p.x - c / 3) * 300)}:${Math.round(p.y)}`)
      .sort(),
  );
  for (const col of cols) expect(col.length).toBeGreaterThan(0);
  expect(cols[0]).not.toEqual(cols[1]);
  expect(cols[1]).not.toEqual(cols[2]);
}
/** A garden with the Záhonek open (1 column unless said) and these plants. */
const bed = (plants: Plant[] = [], columns = 1, more: Partial<GardenState> = {}): GardenState => ({
  ...emptyGarden(),
  areas: { [BED]: { columns, plants } },
  ...more,
});
/** The things of the world built (`things` part): every one unless said. */
const things = (built: readonly string[] = THING_IDS): Record<string, unknown> => ({
  [THINGS_PART.key]: { version: 1, built },
});
/**
 * A wallet of 100 acorns with this garden and every thing of the world built
 * (and anything else in its parts, which may say otherwise).
 */
function purse(garden: GardenState = bed(), parts: Record<string, unknown> = {}): WalletFile {
  const w = wallet({ acorns: 100 });
  return { ...w, parts: { ...w.parts, garden, ...things(), ...parts } };
}
/** The animals part: these visits so far (3 make a friend), food at places. */
const animals = (
  visits: Record<string, number> = {},
  food: Record<string, string> = {},
): Record<string, unknown> => ({ animals: { version: 1, food, visits, today: null } });
const stored = (api: FakeApi) => gardenOf(api.wallet());
const cell = (col: number, row: number) => `garden-cell-${BED}-${col}-${row}`;
const at0 = (col: number, row: number) => `garden-plant-${BED}-${col}-${row}`;
const spot = (col: number, row: number) => `garden-spot-${BED}-${col}-${row}`;

/** The fake API at the page clock's time. */
async function open(page: Page, w: WalletFile, progress: object = STORED): Promise<FakeApi> {
  await page.clock.install({ time: NOON });
  return fakeApi(page, {}, progress, PROFILE, { wallet: w, now: () => NOON });
}

const count = (api: FakeApi, call: string) => api.calls().filter((c) => c === call).length;
const results = (api: FakeApi) => count(api, 'POST /api/results');
const shops = (api: FakeApi) => count(api, 'POST /api/shop');
const beyondStart = (api: FakeApi) => api.calls().filter((c) => c !== 'GET /api/progress');

interface SentBatch {
  games: {
    game: string;
    variant?: string;
    grade: string;
    round?: string;
    finished: boolean;
    answers: { item: string; right: boolean }[];
  }[];
  changes?: { kind: string; grade: string; args: object }[];
}
const sent = (api: FakeApi): SentBatch[] =>
  api.requests
    .filter((r) => r.url().endsWith('/api/results'))
    .map((r) => r.postDataJSON() as SentBatch);
const sentGames = (api: FakeApi) => sent(api).flatMap((b) => b.games);

/** Answers the Příklady problem shown (right, or first a wrong try), by keys or by the keypad's buttons. */
async function solve(page: Page, { wrongFirst = false, touch = false } = {}) {
  const problem = page.getByTestId('problems-problem');
  const [a, op, b] = await Promise.all(
    ['data-a', 'data-op', 'data-b'].map((n) => problem.getAttribute(n)),
  );
  const answer = op === 'add' ? Number(a) + Number(b) : Number(a) - Number(b);
  const enter = async (n: number) => {
    if (!touch) {
      await page.keyboard.type(String(n));
      await page.keyboard.press('Enter');
      return;
    }
    for (const d of String(n)) await page.getByTestId(`numpad-${d}`).click();
    await page.getByTestId('numpad-confirm').click();
  };
  if (wrongFirst) {
    await enter(answer + 1);
    await expect(page.getByTestId('problems-status')).toContainText('Zkus to znovu');
    for (let i = 0; i < 3; i++)
      if (touch) await page.getByTestId('numpad-back').click();
      else await page.keyboard.press('Backspace');
  }
  await enter(answer);
  await expect(page.getByTestId('problems-status')).toContainText('Správně');
  await skipPause(page);
}

/**
 * Plays the watering round ("💧 Zalít"): each question in its subject's game
 * under one strip of `total`; the questions in `wrong` get a wrong first try.
 * Gives the subject of each question, in order.
 */
async function water(
  page: Page,
  total: number,
  { wrong = [] as number[], touch = false } = {},
): Promise<string[]> {
  const subjects: string[] = [];
  for (let i = 1; i <= total; i++) {
    await expectRound(page, i, total);
    const question = page.getByTestId('watering-question');
    await expect(page.getByTestId('watering-round')).toHaveAttribute(
      'data-question',
      String(i - 1),
    );
    const subject = (await question.getAttribute('data-subject'))!;
    subjects.push(subject);
    if (subject === 'english')
      await answerQuiz(page, 1, { total, from: i, wrong: wrong.includes(i) ? [i] : [] });
    else await solve(page, { wrongFirst: wrong.includes(i), touch });
  }
  return subjects;
}

/** The two boxes do not overlap. */
async function apart(a: Locator, b: Locator) {
  const [x, y] = [await a.boundingBox(), await b.boundingBox()];
  expect(x && y).toBeTruthy();
  const overlap =
    x!.x < y!.x + y!.width &&
    y!.x < x!.x + x!.width &&
    x!.y < y!.y + y!.height &&
    y!.y < x!.y + x!.height;
  expect(overlap, `${JSON.stringify(x)} ${JSON.stringify(y)}`).toBe(false);
}

/** Plays a quiz of 3 (a game: sunshine, visitors, a wish's count, the batch). */
async function playGame(page: Page, api: FakeApi, games = 1, grade = '1') {
  for (let i = 0; i < games; i++) {
    const before = sentGames(api).length;
    await page.goto(`/${grade}/english/unit1/quiz`);
    // A game end sends at most every 2 minutes (A2): free changes the app
    // start sent just before must not keep this game waiting.
    await answerQuiz(page, 2, { total: 3 });
    await page.clock.fastForward(SEND_EVERY_MS);
    await answerQuiz(page, 1, { total: 3, from: 3 });
    await expect(page).toHaveURL(new RegExp(`/${grade}/english/unit1/results`));
    await expect.poll(() => sentGames(api).length).toBeGreaterThan(before);
  }
}

/** `SEND_EVERY_MS` (src/lib/state/results-queue.ts): a game end sends at most this often. */
const SEND_EVERY_MS = 2 * 60_000;

/**
 * A tap on a plant away from what hangs on it or stands at its foot (a ripe
 * crop, a weed: buttons of their own over the plant).
 */
const tapPlant = (plant: Locator) => plant.click({ position: { x: 8, y: 8 } });

/**
 * Carries the bed's can by the pointer until its spout is over `target`
 * (round the bed, over no other plant), holds it there a moment and lets go.
 */
async function carry(page: Page, can: Locator, target: Locator) {
  const c = (await can.boundingBox())!;
  const t = (await target.boundingBox())!;
  const from = { x: c.x + c.width / 2, y: c.y + c.height / 2 };
  // The spout, relative to where the can is held (World.svelte, `place`).
  const spout = { x: c.width * 0.45, y: c.height * 0.3 - c.height / 2 };
  const to = { x: t.x + t.width / 2 - spout.x, y: t.y + t.height / 2 - spout.y };
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  // Round the bed, so the spout passes over no other plant on the way.
  const aside = to.x + 3 * c.width;
  await page.mouse.move(aside, from.y, { steps: 4 });
  await page.mouse.move(aside, to.y, { steps: 4 });
  await page.mouse.move(to.x, to.y, { steps: 4 });
  await expect(can).toHaveAttribute('data-home', 'away');
  // Held over the plant: small moves, as a hand does, until the drop lands (a
  // loaded machine may draw the can a frame late).
  const before = await target.getAttribute('data-growth');
  let dx = 2;
  await expect(async () => {
    await page.mouse.move(to.x + dx, to.y);
    dx = -dx;
    expect(await target.getAttribute('data-growth')).not.toBe(before);
  }).toPass({ intervals: [100, 200, 300] });
  await page.mouse.up();
}

test.describe('logged out', () => {
  test('no world: its pages go to the grade, nothing is asked', async ({ page }) => {
    const api = await fakeApi(page);
    for (const url of [
      '/1/me/garden',
      '/1/me/garden/water',
      '/1/me/friends',
      '/1/math/garden',
      '/1/english/garden',
    ]) {
      await page.goto(url);
      await expect(page).toHaveURL('/1');
    }
    expect(api.calls()).toEqual([]);
  });
});

test.describe('logged in', () => {
  test.use({ storage: LOGGED_IN });

  test('the header: "U sovy" back to Můj pokrok, the nest back to its tree', async ({ page }) => {
    await open(page, purse());
    const header = async (title: string, back: string, balance: boolean) => {
      await expect(page.getByTestId('header-title')).toHaveText(new RegExp(`${title}$`));
      await expect(page.getByTestId('header-back')).toHaveAttribute('href', back);
      await expect(page.getByTestId('header-balance')).toHaveCount(balance ? 1 : 0);
      await expect(page.getByRole('link', { name: /Zpět|Domů|⬅/ })).toHaveCount(1);
    };
    await page.goto('/1/me');
    await page.getByTestId('me-tile-world').click();
    await expect(page).toHaveURL('/1/me/garden');
    await header('U sovy', '/1/me', true);
    await page.getByTestId('world-nest').click();
    await expect(page).toHaveURL('/1/me/nest');
    await header('Hnízdo', '/1/me/garden?place=nest', true);
    await page.getByTestId('header-back').click();
    await expect(page.getByTestId('world')).toHaveAttribute('data-place', 'nest');
    // The friends' book by the tree: its own page, back to the tree.
    await page.getByTestId('world-friends').click();
    await expect(page).toHaveURL('/1/me/friends');
    await header('Kamarádi', '/1/me/garden?place=nest', false);
    await page.getByTestId('header-back').click();
    await expect(page.getByTestId('world')).toHaveAttribute('data-place', 'nest');
  });

  test(
    'a dialog stands centred under the header, never over it',
    { tag: '@touch' },
    async ({ page }) => {
      await open(page, purse());
      for (const [w, h] of [
        [360, 740],
        [1280, 800],
      ] as const) {
        await page.setViewportSize({ width: w, height: h });
        await page.goto('/1/me/garden?place=nest');
        await page.getByTestId('world-feeding-bird-feeder').click();
        const dialog = page.getByTestId('garden-dialog');
        await expect(dialog).toBeVisible();
        const box = (await dialog.boundingBox())!;
        const header = (await page.locator('header.sticky-header').boundingBox())!;
        expect(box.y, `${w}`).toBeGreaterThanOrEqual(header.y + header.height);
        expect(box.y + box.height, `${w}`).toBeLessThanOrEqual(h);
        // Centred across the window.
        expect(Math.abs(box.x + box.width / 2 - w / 2), `${w}`).toBeLessThanOrEqual(2);
        // The ✕ in its top right corner, a child-sized target.
        const x = page.getByTestId('garden-close');
        await expect(x).toHaveAccessibleName('Zavřít');
        const xb = (await x.boundingBox())!;
        expect(xb.width, `${w}`).toBeGreaterThanOrEqual(44);
        expect(xb.height, `${w}`).toBeGreaterThanOrEqual(44);
        expect(xb.x + xb.width, `${w}`).toBeLessThanOrEqual(box.x + box.width);
        expect(box.x + box.width - (xb.x + xb.width), `${w}`).toBeLessThanOrEqual(16);
        expect(xb.y - box.y, `${w}`).toBeGreaterThanOrEqual(0);
        expect(xb.y - box.y, `${w}`).toBeLessThanOrEqual(16);
        // The ✕ never covers the title.
        const titleRight = await dialog.getByRole('heading').evaluate((h) => {
          const r = document.createRange();
          r.selectNodeContents(h);
          return r.getBoundingClientRect().right;
        });
        expect(titleRight, `${w}`).toBeLessThanOrEqual(xb.x + 1);
        await x.click();
        await expect(dialog).toBeHidden();
        // Another dialog (two foods, not three) has the very same width.
        await page.getByTestId('world-feeding-krmelec').click();
        await expect(dialog).toBeVisible();
        await expect(dialog.getByTestId('garden-food-hay')).toBeVisible();
        const other = (await dialog.boundingBox())!;
        expect(other.width, `${w}`).toBe(box.width);
        // Esc and a tap on the backdrop close it too.
        await page.keyboard.press('Escape');
        await expect(dialog).toBeHidden();
        await page.getByTestId('world-feeding-krmelec').click();
        await expect(dialog).toBeVisible();
        await page.mouse.click(4, h - 4);
        await expect(dialog).toBeHidden();
      }
    },
  );

  test('just looking asks nothing: only the app start', async ({ page }) => {
    const api = await open(
      page,
      purse(bed([strawberry]), animals({ deer: 1, sparrow: TAME_VISITS })),
    );
    await page.goto('/1/me');
    // Nothing waits in the world: the tile has no badge.
    await expect(page.getByTestId('me-tile-world-badge')).toHaveCount(0);
    await page.getByTestId('me-tile-world').click();
    await page.getByTestId(cell(0, 1)).click();
    await expect(page.getByTestId('garden-dialog')).toBeVisible();
    // The footprint as a small picture, never the word "Kytička" for a carrot.
    await expect(page.getByTestId('garden-footprint-carrot')).toBeVisible();
    await expect(page.getByTestId('garden-seed-carrot')).not.toContainText('Kytička');
    await page.getByTestId('garden-close').click();
    await page.getByTestId('world-feeding-krmelec').click();
    await expect(page.getByTestId('garden-food-hay')).toContainText('Srnka: 1 z 3');
    await expect(page.getByTestId('garden-dialog')).not.toContainText(/Koupit|[Oo]bchod/);
    await page.getByTestId('garden-close').click();
    // The friends' book by the tree: not yet, N of 3, friend; then the gifts and sets.
    await page.getByTestId('world-friends').click();
    const friends = page.getByTestId('friends-friends');
    const legend = friends.getByTestId('album-legend').getByRole('listitem');
    await expect(legend).toContainText(['Ještě nepřišel', 'Chodí na návštěvu', 'Kamarád']);
    await expect(page.getByTestId('friends-friends-count')).toHaveText(/^1 z \d+$/);
    await expect(page.getByTestId('friends-gifts')).toContainText('Dárky a sbírky');
    await expect(page.getByTestId('friends-gifts-count')).toHaveText(/^\d+\snálep/);
    expect(beyondStart(api)).toEqual([]);
  });

  test(
    'signposts at the edges pan a place at a time, never over a bed; by keyboard too',
    { tag: '@touch' },
    async ({ page }) => {
      const api = await open(page, purse(bed([strawberry], 3)));
      await page.setViewportSize({ width: 360, height: 740 });
      await page.goto('/1/me/garden');
      const world = page.getByTestId('world');
      await expect(world).toHaveAttribute('data-fits', 'false');
      await expect(world).toHaveAttribute('data-place', 'flowerbed');
      await expect(page.getByTestId('world-here')).toHaveText('Záhonek');
      const bedBox = page.getByTestId(`garden-bed-${BED}`);
      for (const sign of ['here', 'sign-left', 'sign-right', 'sign-up'])
        await apart(page.getByTestId(`world-${sign}`), bedBox);
      await expect(page.getByTestId('world-sign-right')).toHaveText(/U plotu/);
      await page.getByTestId('world-sign-right').click();
      await expect(world).toHaveAttribute('data-place', 'fence');
      await expect(page.getByTestId('world-here')).toHaveText('U plotu');
      await expect(page.getByTestId('world-feeding-bowl')).toBeInViewport();
      await page.getByTestId('world-sign-up').click();
      await expect(world).toHaveAttribute('data-place', 'forest');
      await expect(page.getByTestId('world-feeding-krmelec')).toBeInViewport();
      // Keyboard: a sign is a button.
      await page.getByTestId('world-sign-left').focus();
      await page.keyboard.press('Enter');
      await expect(world).toHaveAttribute('data-place', 'meadow');
      await page.getByTestId('world-sign-down').focus();
      await page.keyboard.press('Enter');
      await expect(world).toHaveAttribute('data-place', 'flowerbed');
      await expect(page.getByTestId(at0(0, 0))).toBeInViewport();
      expect(beyondStart(api)).toEqual([]);
    },
  );

  test(
    "a phone at the tree: the friends' book is in view, a big enough tap, clear of the nest and the feeder",
    { tag: '@touch' },
    async ({ page }) => {
      await open(page, purse());
      await page.setViewportSize({ width: 360, height: 740 });
      await page.goto('/1/me/garden?place=nest');
      await expect(page.getByTestId('world')).toHaveAttribute('data-place', 'nest');
      const book = page.getByTestId('world-friends');
      await expect(book).toBeInViewport({ ratio: 0.99 });
      await expect(book).toHaveAccessibleName('Kamarádi');
      const box = (await book.boundingBox())!;
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(48);
      for (const other of ['world-nest', 'world-feeding-bird-feeder', 'world-feeding-nut-bowl'])
        await apart(page.getByTestId(other), book);
      await book.click();
      await expect(page).toHaveURL('/1/me/friends');
    },
  );

  test('a wide screen shows the whole world: every place, no signs', async ({ page }) => {
    await open(page, purse(bed([strawberry], 2)));
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/1/me/garden');
    await expect(page.getByTestId('world')).toHaveAttribute('data-fits', 'true');
    await expect(
      page.locator('[data-testid^="world-sign-"], [data-testid="world-here"]'),
    ).toHaveCount(0);
    for (const id of [
      'world-nest',
      'world-friends',
      'world-feeding-krmelec',
      'world-feeding-bowl',
      `garden-bed-${BED}`,
    ])
      await expect(page.getByTestId(id)).toBeInViewport();
    // The starter nest is the tree's own; no spell cast today, no sky got.
    await expect(page.getByTestId('world-home')).toHaveCount(0);
    await expect(page.getByTestId('world-spells')).toHaveCount(0);
    await expect(page.getByTestId('world-sky')).toHaveCount(0);
  });

  test("the home got in the nest stands at the tree, today's spell plays over the sky, at night too", async ({
    page,
  }) => {
    const nest = emptyNest();
    const w = purse(bed([strawberry]));
    const api = await open(page, {
      ...w,
      nest: {
        ...nest,
        owned: [...nest.owned, 'home-cosy'],
        placed: { ...nest.placed, home: 'home-cosy' },
        colors: { 'home-cosy': 2 },
        spells: { fireworks: '2026-12-09' },
      },
    });
    await page.addInitScript(() => localStorage.setItem('hrave-uceni:theme', 'night'));
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/1/me/garden');
    await expect(page.getByTestId('world')).toHaveAttribute('data-fits', 'true');
    // The home in its colour, its front part over the owl's feet, around the way into the nest.
    const home = page.getByTestId('world-home');
    await expect(home).toHaveAttribute('data-item', 'home-cosy');
    await expect(home).toHaveAttribute('data-hue', '2');
    await expect(page.getByTestId('world-home-front')).toHaveCount(1);
    // Polled: under load the world may still be settling its scale between two measurements.
    const around = async () => {
      const [h, n] = [await home.boundingBox(), await page.getByTestId('world-nest').boundingBox()];
      if (!h || !n) return false;
      return (
        h.x < n.x + n.width && n.x < h.x + h.width && h.y < n.y + n.height && n.y < h.y + h.height
      );
    };
    await expect.poll(around).toBe(true);
    // The spell once over the whole sky (bursts spread, no block per place), above the hills'
    // things, over the night's tint, taking no taps.
    const spells = page.getByTestId('world-spells');
    await expect(spells).toHaveAttribute('data-spells', 'fireworks');
    const drawn = spells.locator('[data-effect="fireworks"] [data-sky-piece="burst"]');
    await expectSpread(spells, drawn);
    const krmelec = (await page.getByTestId('world-feeding-krmelec').boundingBox())!;
    for (const box of await Promise.all((await drawn.all()).map((d) => d.boundingBox())))
      expect(box!.y + box!.height).toBeLessThan(krmelec.y);
    const style = (sel: string) =>
      page.locator(sel).evaluate((el) => {
        const s = getComputedStyle(el);
        return { z: Number(s.zIndex), display: s.display, events: s.pointerEvents };
      });
    const [over, tint] = [await style('[data-testid="world-spells"]'), await style('.night-tint')];
    expect(tint.display).toBe('block');
    expect(over.z).toBeGreaterThan(tint.z);
    expect(over.events).toBe('none');
    // A place per screen: the spell over the far place shown.
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto('/1/me/garden?place=meadow');
    await expect(page.getByTestId('world')).toHaveAttribute('data-place', 'meadow');
    await expect
      .poll(() =>
        drawn.evaluateAll(
          (all) =>
            all.filter((d) => {
              const r = d.getBoundingClientRect();
              return r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight;
            }).length,
        ),
      )
      .toBeGreaterThan(0);
    // The way into the nest still works.
    await page.goto('/1/me/garden?place=nest');
    await page.getByTestId('world-nest').click();
    await expect(page).toHaveURL('/1/me/nest');
    expect(beyondStart(api)).toEqual([]);
  });

  for (const theme of ['morning', 'night'] as const)
    test(`the sky got in the nest shows over the world's sky, under today's spell (${theme})`, async ({
      page,
    }) => {
      const nest = emptyNest();
      const api = await open(page, {
        ...purse(bed([strawberry])),
        nest: {
          ...nest,
          owned: [...nest.owned, 'sky-stars'],
          placed: { ...nest.placed, sky: 'sky-stars' },
          spells: { fireworks: '2026-12-09' },
        },
      });
      await page.addInitScript((t) => localStorage.setItem('hrave-uceni:theme', t), theme);
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.goto('/1/me/garden');
      await expect(page.getByTestId('world')).toHaveAttribute('data-fits', 'true');
      // The nest's stars once over the whole sky (spread, no block per place), above everything tapped.
      const sky = page.getByTestId('world-sky');
      await expect(sky).toHaveAttribute('data-item', 'sky-stars');
      const drawn = sky.locator('[data-effect="sky-stars"] [data-sky-piece="star"]');
      await expectSpread(sky, drawn);
      const tops = await Promise.all(
        ['world-nest', 'world-friends', 'world-feeding-krmelec', `garden-bed-${BED}`].map(
          async (id) => (await page.getByTestId(id).boundingBox())!.y,
        ),
      );
      for (const box of await Promise.all((await drawn.all()).map((d) => d.boundingBox())))
        expect(box!.y + box!.height).toBeLessThan(Math.min(...tops));
      // Over the night's tint (stars glow), under the spell, taking no taps.
      const style = (sel: string) =>
        page.locator(sel).evaluate((el) => {
          const s = getComputedStyle(el);
          return { z: Number(s.zIndex) || 0, display: s.display, events: s.pointerEvents };
        });
      const [item, spell, tint] = [
        await style('[data-testid="world-sky"]'),
        await style('[data-testid="world-spells"]'),
        await style('.night-tint'),
      ];
      expect(tint.display).toBe(theme === 'night' ? 'block' : 'none');
      expect(item.z).toBeGreaterThan(tint.z);
      expect(item.events).toBe('none');
      expect(spell.z).toBe(item.z);
      const spellAfter = await page.evaluate(
        () =>
          !!(
            document
              .querySelector('[data-testid="world-sky"]')!
              .compareDocumentPosition(document.querySelector('[data-testid="world-spells"]')!) &
            Node.DOCUMENT_POSITION_FOLLOWING
          ),
      );
      expect(spellAfter).toBe(true);
      expect(beyondStart(api)).toEqual([]);
    });

  test(
    'the owl shows a trick when her tree comes into view, once per arrival and at most once a minute, at random but never the same twice, silently',
    { tag: '@touch' },
    async ({ page }) => {
      const nest = emptyNest();
      const api = await open(page, {
        ...purse(bed([strawberry])),
        nest: {
          ...nest,
          owned: [...nest.owned, 'trick-wink'],
          tricks: ['trick-wink', 'trick-wave'],
        },
      });
      await page.setViewportSize({ width: 360, height: 740 });
      await page.goto('/1/me/garden');
      const world = page.getByTestId('world');
      const owl = page.getByTestId('world-owl');
      const show = world.getByTestId('trick-show');
      await expect(world).toHaveAttribute('data-place', 'flowerbed');
      // Not at the tree: nothing.
      await page.clock.runFor(TRICK_MS);
      await expect(owl).toHaveAttribute('data-shows', '0');
      await expect(show).toHaveCount(0);
      // To the tree: one of her active tricks (the wallet's), its particles and shout around her.
      await page.getByTestId('world-sign-left').click();
      await expect(world).toHaveAttribute('data-place', 'nest');
      await expect(owl).toHaveAttribute('data-trick', /^(wink|wave)$/);
      const first = (await owl.getAttribute('data-trick'))!;
      await expect(show).toHaveAttribute('data-trick', first);
      await expect(show.getByTestId('trick-shout')).toBeInViewport();
      // Over after its time, and not again while she stays in view.
      await page.clock.runFor(TRICK_MS + 100);
      await expect(show).toHaveCount(0);
      await expect(owl).not.toHaveAttribute('data-trick');
      await page.clock.runFor(5000);
      await expect(owl).toHaveAttribute('data-shows', '1');
      // Away and straight back: nothing (at most one trick a minute).
      const awayAndBack = async () => {
        await page.getByTestId('world-sign-right').click();
        await expect(world).toHaveAttribute('data-place', 'flowerbed');
        await page.getByTestId('world-sign-left').click();
        await expect(world).toHaveAttribute('data-place', 'nest');
      };
      await awayAndBack();
      await page.clock.runFor(TRICK_MS);
      await expect(owl).toHaveAttribute('data-shows', '1');
      await expect(show).toHaveCount(0);
      // A minute later, away and back: the other one (never the same twice in a row).
      await page.clock.runFor(ARRIVAL_TRICK_GAP_MS);
      await awayAndBack();
      await expect(owl).toHaveAttribute('data-trick', first === 'wink' ? 'wave' : 'wink');
      await expect(owl).toHaveAttribute('data-shows', '2');
      // The world stays calm: no sound. Tapping her still opens the nest.
      expect(await effectLog(page)).toEqual([]);
      await page.clock.runFor(TRICK_MS + 100);
      await page.getByTestId('world-nest').click();
      await expect(page).toHaveURL('/1/me/nest');
      // Back from the nest within the minute: the gap holds across pages.
      await page.getByTestId('header-back').click();
      await expect(world).toHaveAttribute('data-place', 'nest');
      await page.clock.runFor(TRICK_MS);
      await expect(owl).toHaveAttribute('data-shows', '0');
      expect(beyondStart(api)).toEqual([]);
    },
  );

  test('a wide screen: the owl shows her trick once when the world opens', async ({ page }) => {
    await open(page, purse(bed([strawberry])));
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/1/me/garden');
    await expect(page.getByTestId('world')).toHaveAttribute('data-fits', 'true');
    const owl = page.getByTestId('world-owl');
    // The starter wave counts as a trick.
    await expect(owl).toHaveAttribute('data-trick', 'wave');
    await page.clock.runFor(TRICK_MS + 5000);
    await expect(owl).not.toHaveAttribute('data-trick');
    await expect(owl).toHaveAttribute('data-shows', '1');
  });

  test('the first area is free with the first game: the Záhonek, 1 column; before it a fence with a lock', async ({
    page,
  }) => {
    const api = await open(page, purse(emptyGarden()));
    await page.goto('/1/me/garden');
    // Before it, every bed is a fence with a lock where it will be; a tap says why.
    await expect(page.getByTestId('garden-area-lock-meadow')).toBeVisible();
    await page.getByTestId(`garden-area-lock-${BED}`).click();
    await expect(page.getByTestId('garden-dialog')).toContainText(
      'Zahraj si první hru a otevře se ti Záhonek.',
    );
    await page.getByTestId('garden-close').click();
    await playGame(page, api);
    await page.goto('/1/me/garden');
    await expect(page.getByTestId(`garden-bed-${BED}`)).toBeVisible();
    expect(stored(api).areas).toEqual({ [BED]: { columns: 1, plants: [] } });
    expect(shops(api)).toBe(0);
  });

  test('a grade 2 child: the first game opens the Záhonek too, widened by the album of grade 2', async ({
    page,
  }) => {
    // A short quiz in grade 2 too (the fixture sets grade 1's).
    await page.addInitScript(() => localStorage.setItem('hrave-uceni:grade-2:en:max-game', '3'));
    // Nothing known yet in any album.
    const learning = { ...PROGRESS, items: { 'math:3+4': item(3) }, best: {}, recent: [] };
    const api = await open(page, purse(emptyGarden()), learning);
    await page.goto('/2/me/garden');
    // Before the first game the world starts at the Záhonek, which it opens (owner: never Louka first).
    await expect(page.getByTestId('world')).toHaveAttribute('data-place', BED);
    await page.getByTestId(`garden-area-lock-${BED}`).click();
    await expect(page.getByTestId('garden-dialog')).toContainText(
      'Zahraj si první hru a otevře se ti Záhonek.',
    );
    await page.getByTestId('garden-close').click();
    await playGame(page, api, 1, '2');
    expect(stored(api).areas).toEqual({ [BED]: { columns: 1, plants: [] } });
    await page.goto('/2/me/garden');
    await expect(page.getByTestId('world')).toHaveAttribute('data-place', BED);
    await expect(page.getByTestId('garden-area-lock-meadow')).toBeVisible();
    // Its next column counts the album of the grade played (2), not of its own grade (1).
    await page.getByTestId(`garden-column-${BED}`).click();
    await expect(page.getByTestId('garden-dialog')).toContainText(
      'Otevře se, až v albu 2. třídy získáš první nálepku.',
    );
  });

  test('sow (one request), water by keyboard: right answers fill the can, the round ends at the bed', async ({
    page,
  }) => {
    const api = await open(page, purse());
    await page.goto('/1/me/garden');
    await page.getByTestId(cell(0, 1)).click();
    await page.getByTestId('garden-pick-strawberry').click();
    await expect(page.getByTestId('garden-dialog').getByRole('heading')).toHaveText(
      'Zasadit jahody za 2 žaludy?',
    );
    await page.getByTestId('garden-yes').click();
    await expect(page.getByTestId('header-balance')).toHaveText('98 žaludů');
    await expect(page.getByTestId(at0(0, 1))).toHaveAttribute('data-stage', 'seed');
    expect(beyondStart(api)).toEqual(['POST /api/shop']);

    // The can is empty (its drops all empty, no label over it): a tap says how it fills, then the round.
    const can = page.getByTestId(`garden-can-${BED}`);
    await expect(can).toHaveAttribute('data-water', '0');
    await expect(can).not.toContainText('Naplnit');
    await can.click();
    await expect(page.getByTestId('garden-dialog').getByRole('heading')).toHaveText(
      'Konvičku naplníš správnými odpověďmi.',
    );
    await expect(page.getByTestId('garden-yes')).toHaveText('💧 Jít plnit');
    await page.getByTestId('garden-yes').click();
    await expect(page).toHaveURL('/1/me/garden/water');
    const subjects = await water(page, 5, { wrong: [2] });
    expect(new Set(subjects)).toEqual(new Set(['english', 'math']));
    // It ends on the world at the bed, the can with a drop per right answer, a short hint.
    await expect(page).toHaveURL('/1/me/garden?place=flowerbed&filled=1');
    await expect(can).toHaveAttribute('data-water', '4');
    await expect(page.getByTestId('world-callout')).toHaveText(/V konvičce 4\s+kapky/);
    await expect.poll(() => results(api)).toBe(1);
    const games = sentGames(api);
    expect(games.map((g) => g.game).sort()).toEqual(['english:quiz', 'math:problems']);
    for (const g of games)
      expect(g).toMatchObject({ variant: 'garden', grade: '1', finished: true });
    expect(stored(api)).toMatchObject({ water: 4 });
    // Watering is the round's own: no sunshine for it.
    expect(stored(api).areas[BED]!.plants[0]).toMatchObject({ seed: 'strawberry', growth: 0 });
  });

  test('a wrong answer brings no drop', async ({ page }) => {
    const api = await open(page, purse(bed([strawberry])));
    await page.goto('/1/me/garden');
    await page.getByTestId(`garden-can-${BED}`).click();
    await page.getByTestId('garden-yes').click();
    await water(page, 5, { wrong: [1, 2, 3, 4, 5] });
    await expect(page).toHaveURL('/1/me/garden?place=flowerbed&filled=1');
    await expect(page.getByTestId(`garden-can-${BED}`)).toHaveAttribute('data-water', '0');
    await expect(page.getByTestId('world-callout')).toHaveText(/Zkusíme to příště/);
    await expect.poll(() => results(api)).toBe(1);
    expect(stored(api)).toMatchObject({ water: 0 });
  });

  test(
    'water by touch: one round across the subjects, one batch',
    { tag: '@touch' },
    async ({ page }) => {
      const api = await open(page, purse(bed([strawberry])));
      await page.goto('/1/me/garden');
      await page.getByTestId(`garden-can-${BED}`).click();
      await page.getByTestId('garden-yes').click();
      await water(page, 5, { touch: true });
      await expect(page).toHaveURL(/\/1\/me\/garden\?place=flowerbed&filled=1/);
      await expect(page.getByTestId(`garden-can-${BED}`)).toHaveAttribute('data-water', '5');
      await expect.poll(() => results(api)).toBe(1);
      expect(sentGames(api).flatMap((g) => g.answers)).toHaveLength(5);
    },
  );

  test("carry the can, or Zalít in a plant's menu (tap or Enter): a drop each, the can flies home, free", async ({
    page,
  }) => {
    const api = await open(page, purse(bed([strawberry, plant('lettuce', 0, 1)], 1, { water: 3 })));
    await page.goto('/1/me/garden');
    const can = page.getByTestId(`garden-can-${BED}`);
    const d = page.getByTestId(at0(0, 0));
    const t = page.getByTestId(at0(0, 1));
    await expect(can).toHaveAttribute('data-water', '3');
    // Carried by the pointer: it pours on the plant under its spout.
    await carry(page, can, d);
    await expect(d).toHaveAttribute('data-growth', '1');
    await expect(can).toHaveAttribute('data-water', '2');
    await expect(can).toHaveAttribute('data-home', 'home');
    // A tap on a plant opens its menu and pours nothing; its Zalít pours, the can visits and flies back.
    await t.click();
    await expect(page.getByTestId('garden-dialog')).toBeVisible();
    await expect(t).toHaveAttribute('data-growth', '0');
    await expect(can).toHaveAttribute('data-water', '2');
    await page.getByTestId('garden-pour').click();
    await expect(t).toHaveAttribute('data-growth', '1');
    await expect(can).toHaveAttribute('data-water', '1');
    await expect(can).toHaveAttribute('data-home', 'home');
    // Keyboard: Enter on a focused plant opens the same menu.
    await d.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('garden-dialog')).toBeVisible();
    await page.keyboard.press('Tab');
    await expect(page.getByTestId('garden-pour')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(d).toHaveAttribute('data-stage', 'grown');
    await expect(can).toHaveAttribute('data-water', '0');
    // Grown, or the can empty: no Zalít in the menu.
    await tapPlant(d);
    await expect(page.getByTestId('garden-move')).toBeVisible();
    await expect(page.getByTestId('garden-pour')).toHaveCount(0);
    await page.getByTestId('garden-close').click();
    expect(beyondStart(api)).toEqual([]);
    // They ride with the next batch; the API pours the same.
    await playGame(page, api);
    expect(sent(api)[0].changes?.map((c) => c.kind)).toEqual(['pour', 'pour', 'pour']);
    expect(stored(api).water).toBe(0);
  });

  test('a can carried to the edge pans the world, then flies home', async ({ page }) => {
    await open(page, purse(bed([strawberry], 1, { water: 2 })));
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto('/1/me/garden');
    const world = page.getByTestId('world');
    await expect(world).toHaveAttribute('data-place', 'flowerbed');
    const can = page.getByTestId(`garden-can-${BED}`);
    const c = (await can.boundingBox())!;
    await page.mouse.move(c.x + c.width / 2, c.y + c.height / 2);
    await page.mouse.down();
    await page.mouse.move(180, 400, { steps: 6 });
    await page.mouse.move(354, 400, { steps: 6 });
    await expect(world).toHaveAttribute('data-place', 'fence');
    await page.mouse.up();
    await expect(can).toHaveAttribute('data-home', 'home');
    await expect(can).toHaveAttribute('data-water', '2');
  });

  test('column 2 is locked until the first sticker, then widened (one request)', async ({
    page,
  }) => {
    const learning = { ...PROGRESS, items: { 'math:3+4': item(3) }, best: {}, recent: [] };
    const api = await open(page, purse(), learning);
    await page.goto('/1/me/garden');
    const column = page.getByTestId(`garden-column-${BED}`);
    await expect(column).toHaveAttribute('data-state', 'locked');
    await column.click();
    await expect(page.getByTestId('garden-dialog')).toContainText(
      'Otevře se, až v albu 1. třídy získáš první nálepku.',
    );
    await page.getByTestId('garden-close').click();
    await page.getByTestId(`garden-can-${BED}`).click();
    await page.getByTestId('garden-yes').click();
    await water(page, 1);
    await expect(column).toHaveAttribute('data-state', 'buy');
    await column.click();
    await expect(page.getByTestId('garden-dialog').getByRole('heading')).toHaveText(
      'Rozšířit záhon za 5 žaludů?',
    );
    await page.getByTestId('garden-yes').click();
    await expect(column).toHaveAttribute('data-state', 'locked');
    expect(shops(api)).toBe(1);
    expect(stored(api).areas[BED]!.columns).toBe(2);
  });

  test('a tree needs 2 × 2: not in a half taken column, in two it takes four cells', async ({
    page,
  }) => {
    const api = await open(page, purse(bed([strawberry], 2)));
    await page.goto('/1/me/garden');
    await page.getByTestId(cell(1, 0)).click();
    await expect(page.getByTestId('garden-seed-apple')).toHaveAttribute('data-state', 'nofit');
    await expect(page.getByTestId('garden-seed-currant')).toHaveAttribute('data-state', 'ok');
    await page.getByTestId('garden-close').click();
    await page.getByTestId(at0(0, 0)).click();
    await page.getByTestId('garden-remove').click();
    await page.getByTestId('garden-yes').click();
    await page.getByTestId(cell(1, 1)).click();
    await page.getByTestId('garden-pick-apple').click();
    await page.getByTestId('garden-yes').click();
    await expect(page.getByTestId(at0(0, 0))).toHaveAttribute('data-kind', 'tree');
    expect(shops(api)).toBe(1);
    expect(stored(api).areas[BED]!.plants).toEqual([plant('apple', 0, 0)]);
  });

  test('weeds are tufts in the soil: a tap says what pulls it, right pulls it, wrong leaves it', async ({
    page,
  }) => {
    const weedsUp = [
      { area: BED, col: 0, row: 0, at: 4 },
      { area: BED, col: 1, row: 1, at: 8 },
    ];
    const api = await open(page, purse(bed([], 2, { weeds: weedsUp })), MATH_KNOWN);
    await page.goto('/1/me/garden');
    const weeds = page.locator('[data-testid^="garden-weed-"]');
    await expect(weeds).toHaveCount(2);
    const first = page.getByTestId(`garden-weed-${BED}-0-0`);
    // In the soil: inside the bed.
    const inBed = (await page.getByTestId(`garden-bed-${BED}`).boundingBox())!;
    const w = (await weeds.first().boundingBox())!;
    expect(w.y + w.height).toBeLessThanOrEqual(inBed.y + inBed.height + 1);
    // A tap asks first (owner, 2026-12-14), then the question names its weed's cell.
    // The second weed first: the first stays at its cell.
    await page.getByTestId(`garden-weed-${BED}-1-1`).click();
    await expect(page.getByTestId('garden-dialog').getByRole('heading')).toHaveText('Plevel!');
    await expect(page.getByTestId('garden-weed-text')).toHaveText(
      'Vytrhneš ho, když odpovíš správně.',
    );
    await expect(page.getByTestId('garden-yes')).toHaveText('Jít na otázku');
    await page.getByTestId('garden-yes').click();
    await expect(page).toHaveURL(`/1/math/garden?weed=${BED}-1-1`);
    await solve(page);
    await expect(page.getByTestId('garden-done-title')).toHaveText('Plevel je pryč! 🌿');
    await page.getByTestId('garden-done-back').click();
    await expect(weeds).toHaveCount(1);
    // The other weed stays where it was, at its own cell; its question is asked in turn.
    await expect(first).toBeVisible();
    await expect(page.getByTestId(`garden-weed-${BED}-1-1`)).toHaveCount(0);
    await first.click();
    await expect(page.getByTestId('garden-dialog').getByRole('heading')).toHaveText('Plevel!');
    await page.getByTestId('garden-yes').click();
    await solve(page, { wrongFirst: true });
    await expect(page.getByTestId('garden-done-title')).toHaveText('Zkusíme to příště 🌱');
    await page.getByTestId('garden-done-back').click();
    await expect(weeds).toHaveCount(1);
    expect(sentGames(api)[0]).toMatchObject({
      game: 'math:problems',
      variant: `garden-weed-${BED}-1-1`,
    });
    expect(stored(api).weeds).toEqual([{ area: BED, col: 0, row: 0, at: 4 }]);
  });

  test('a weeded plant takes no water and gives no harvest until the weed is pulled', async ({
    page,
  }) => {
    const currant = plant('currant', 0, 0, { growth: 2, produce: 0 });
    const carrot = plant('carrot', 1, 0, { growth: 2 });
    const weedsUp = [
      { area: BED, col: 0, row: 1, at: 4 },
      { area: BED, col: 1, row: 0, at: 8 },
    ];
    const api = await open(
      page,
      purse(bed([currant, carrot], 2, { water: 3, weeds: weedsUp })),
      MATH_KNOWN,
    );
    await page.goto('/1/me/garden');
    // The weeds stand at the plants' feet.
    await expect(page.locator('[data-testid^="garden-weed-"]')).toHaveCount(2);
    for (const [col, row] of [
      [0, 0],
      [1, 0],
    ] as const) {
      // By keyboard: on a one-cell plant the weed at its foot takes most of it.
      await page.getByTestId(at0(col, row)).press('Enter');
      const dialog = page.getByTestId('garden-dialog');
      await expect(dialog.getByTestId('garden-weeded')).toHaveText('Nejdřív vytrhni plevel 🌿');
      await expect(dialog.getByTestId('garden-pour')).toHaveCount(0);
      await expect(dialog.getByTestId('garden-harvest')).toHaveCount(0);
      await expect(dialog.getByTestId('garden-harvest-note')).toHaveCount(0);
      await page.getByTestId('garden-close').click();
    }
    // The ripe carrot's crop says the same.
    await page.getByTestId(`garden-fruit-${BED}-1-0-0`).press('Enter');
    await expect(page.getByTestId('garden-message')).toHaveText('Nejdřív vytrhni plevel 🌿');
    // Dragged over a weeded plant, the can pours nothing.
    const can = page.getByTestId(`garden-can-${BED}`);
    const from = (await can.boundingBox())!;
    const to = (await page.getByTestId(at0(0, 0)).boundingBox())!;
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await page.mouse.down();
    for (let i = 1; i <= 8; i++)
      await page.mouse.move(
        from.x + ((to.x + to.width / 2 - from.x) * i) / 8,
        from.y + ((to.y + to.height / 2 - from.y) * i) / 8,
      );
    await page.mouse.up();
    await expect(can).toHaveAttribute('data-water', '3');
    expect(beyondStart(api)).toEqual([]);
  });

  test('moving and pulling out ask nothing: they ride with the next batch', async ({ page }) => {
    const api = await open(page, purse(bed([strawberry, plant('lettuce', 1, 0)], 2)));
    await page.goto('/1/me/garden');
    await page.getByTestId(at0(0, 0)).click();
    await page.getByTestId('garden-move').click();
    await expect(page.getByTestId(at0(0, 0))).toHaveClass(/is-chosen/);
    await page.getByTestId(spot(1, 1)).click();
    await expect(page.getByTestId('garden-move-hint')).toHaveText(
      'Ťukni ještě jednou a přesadí se.',
    );
    await page.getByTestId(spot(1, 1)).click();
    await expect(page.getByTestId('garden-message')).toHaveText('Přesazeno 🌱');
    await page.getByTestId(at0(1, 0)).click();
    await page.getByTestId('garden-remove').click();
    await page.getByTestId('garden-yes').click();
    await expect(page.getByTestId(cell(1, 0))).toBeVisible();
    expect(beyondStart(api)).toEqual([]);
    await playGame(page, api);
    expect(sent(api)[0].changes?.map((c) => c.kind)).toEqual(['move-plant', 'remove-plant']);
    await expect
      .poll(() => stored(api).areas[BED]!.plants)
      .toEqual([expect.objectContaining({ seed: 'strawberry', col: 1, row: 1 })]);
  });

  test('a plant’s menu frames it and says its cells; sowing says what fits', async ({ page }) => {
    await open(page, purse(bed([plant('lettuce', 0, 0), plant('currant', 1, 0)], 4)));
    await page.goto('/1/me/garden');
    await expect(page.getByTestId(`garden-plot-${BED}-1-0`)).toHaveAttribute('data-cells', '2');
    await expect(page.getByTestId(`garden-plot-${BED}-0-1`)).toHaveAttribute('data-cells', '1');
    await expect(page.getByTestId(`garden-framed-${BED}`)).toHaveCount(0);
    await page.getByTestId(at0(1, 0)).click();
    await expect(page.getByTestId(`garden-framed-${BED}`)).toBeVisible();
    await expect(page.getByTestId('garden-cells-label')).toHaveText('2 políčka');
    await expect(page.getByTestId('garden-takes')).toHaveText('Zabírá 2 políčka · celý sloupeček');
    await page.getByTestId('garden-close').click();
    await expect(page.getByTestId(`garden-framed-${BED}`)).toHaveCount(0);
    await page.getByTestId(cell(0, 1)).click();
    await expect(page.getByTestId('garden-fits')).toHaveText('Sem se vejde: 1 políčko');
    await expect(page.getByTestId('garden-footprint-apple')).toContainText('4 políčka');
    await page.getByTestId('garden-close').click();
    await page.getByTestId(cell(2, 1)).click();
    await expect(page.getByTestId('garden-fits')).toHaveText('Sem se vejde: 4 políčka · 2 × 2');
  });

  test('the plant menu always says the harvest: Sklidit, or when (a one-cell plant is picked whole)', async ({
    page,
  }) => {
    const carrot = plant('carrot', 0, 0, { growth: 2 });
    const young = plant('lettuce', 0, 1);
    const tree = plant('apple', 1, 0, { growth: 8 });
    const bush = plant('currant', 3, 0, { growth: 4, produce: 2 });
    const api = await open(page, purse(bed([carrot, young, tree, bush], 4, { games: 2 })));
    await page.goto('/1/me/garden');
    const menu = async (col: number, row: number) => {
      await tapPlant(page.getByTestId(at0(col, row)));
      return page.getByTestId('garden-dialog');
    };
    // A growing plant: picked once grown.
    let dialog = await menu(0, 1);
    await expect(dialog.getByTestId('garden-stage')).toContainText('Semínko v zemi');
    await expect(dialog.getByTestId('garden-harvest-note')).toHaveText('Až vyroste, půjde sklidit');
    await page.getByTestId('garden-close').click();
    // A grown tree with nothing on it: when its crop ripens (every 5th game; 2 played).
    dialog = await menu(1, 0);
    await expect(dialog.getByTestId('garden-stage')).toHaveText('Je v plné kráse ✨');
    await expect(dialog.getByTestId('garden-harvest-note')).toHaveText('Úroda dozraje za 3 hry');
    await expect(dialog.getByTestId('garden-harvest')).toHaveCount(0);
    await page.getByTestId('garden-close').click();
    // A bush with its crop: Sklidit with the count.
    dialog = await menu(3, 0);
    await expect(dialog.getByTestId('garden-stage')).toHaveText('Nese úrodu 🧺');
    await expect(dialog.getByTestId('garden-harvest')).toHaveText('🧺 Sklidit (2)');
    await page.getByTestId('garden-close').click();
    // A grown carrot is ripe: picked whole, its cell free again.
    dialog = await menu(0, 0);
    await expect(dialog.getByTestId('garden-stage')).toHaveText('Nese úrodu 🧺');
    await expect(dialog).not.toContainText('Kvete');
    await dialog.getByTestId('garden-harvest').click();
    await expect(page.getByTestId('garden-message')).toHaveText('Do košíku: 1× mrkev 🧺');
    await expect(page.getByTestId(at0(0, 0))).toHaveCount(0);
    await expect(page.getByTestId(`garden-basket-${BED}`)).toHaveAttribute('data-count', '1');
    expect(beyondStart(api)).toEqual([]);
  });

  test('moving by taps: green places, a preview first, the others make room; Zrušit, Esc and the plant itself cancel', async ({
    page,
  }) => {
    // The owner's example: a lettuce onto the currant's top cell.
    const plants = [plant('lettuce', 0, 0), plant('carrot', 0, 1), plant('currant', 1, 0)];
    const api = await open(page, purse(bed(plants, 2)));
    await page.goto('/1/me/garden');
    const bar = page.getByTestId('garden-movebar');
    const hint = page.getByTestId('garden-move-hint');
    const lettuce = async () => {
      await page.getByTestId(at0(0, 0)).click();
      await page.getByTestId('garden-move').click();
      await expect(bar).toContainText('Přesazuješ: Salát');
    };
    await lettuce();
    await expect(hint).toHaveText('Ťukni na zelené políčko.');
    await expect(page.getByTestId('garden-cells-label')).toHaveText('↔️ 1 políčko');
    for (const [c, r] of [
      [0, 1],
      [1, 0],
      [1, 1],
    ])
      await expect(page.getByTestId(spot(c, r))).toHaveAttribute('data-target', 'ok');
    await expect(page.getByTestId(spot(0, 0))).toHaveAttribute('data-target', 'self');
    await page.getByTestId('garden-move-cancel').click();
    await expect(bar).toHaveCount(0);
    // The first tap shows where everything would go; Esc cancels.
    await lettuce();
    await page.getByTestId(spot(1, 0)).click();
    await expect(hint).toHaveText('Ťukni ještě jednou a rostlinky se posunou.');
    await expect(page.getByTestId(`garden-ghost-${BED}-1-0`)).toHaveAttribute(
      'data-seed',
      'lettuce',
    );
    await expect(page.getByTestId(`garden-ghost-${BED}-0-0`)).toHaveAttribute(
      'data-seed',
      'currant',
    );
    await expect(page.getByTestId(`garden-ghost-${BED}-1-1`)).toHaveAttribute(
      'data-seed',
      'carrot',
    );
    await page.keyboard.press('Escape');
    await expect(bar).toHaveCount(0);
    await expect(page.getByTestId(at0(1, 0))).toHaveAttribute('data-seed', 'currant');
    // A tap on the plant itself: it stays.
    await lettuce();
    await page.getByTestId(spot(0, 0)).click();
    await expect(bar).toHaveCount(0);
    // Another place moves the preview; a second tap on it moves them all.
    await lettuce();
    await page.getByTestId(spot(0, 1)).click();
    await expect(hint).toHaveText('Ťukni ještě jednou a rostlinky se posunou.');
    await page.getByTestId(spot(1, 0)).click();
    await expect(page.getByTestId(spot(1, 0))).toHaveAttribute('data-preview', 'true');
    await expect(page.getByTestId(spot(0, 1))).not.toHaveAttribute('data-preview', 'true');
    await page.getByTestId(spot(1, 0)).click();
    await expect(page.getByTestId('garden-message')).toHaveText(
      'Přesazeno 🌱 Ostatní rostlinky se posunuly.',
    );
    await expect(page.getByTestId(at0(0, 0))).toHaveAttribute('data-seed', 'currant');
    await expect(page.getByTestId(at0(1, 0))).toHaveAttribute('data-seed', 'lettuce');
    await expect(page.getByTestId(at0(1, 1))).toHaveAttribute('data-seed', 'carrot');
    expect(beyondStart(api)).toEqual([]);
    await playGame(page, api);
    expect(sent(api)[0].changes).toEqual([
      { kind: 'move-plant', grade: '1', args: { area: BED, col: 0, row: 0, toCol: 1, toRow: 0 } },
    ]);
    // The API makes the same room.
    expect(
      stored(api)
        .areas[BED]!.plants.map((p) => `${p.seed}@${p.col},${p.row}`)
        .sort(),
    ).toEqual(['carrot@1,1', 'currant@0,0', 'lettuce@1,0']);
  });

  test('moving where the others would not fit says why', async ({ page }) => {
    await open(page, purse(bed([plant('apple', 0, 0), plant('lettuce', 2, 0)], 3)));
    await page.goto('/1/me/garden');
    await page.getByTestId(at0(2, 0)).click();
    await page.getByTestId('garden-move').click();
    // A tree needs two free columns side by side: a lettuce in the middle leaves none.
    await expect(page.getByTestId(spot(1, 0))).toHaveAttribute('data-target', 'no');
    await expect(page.getByTestId(spot(0, 0))).toHaveAttribute('data-target', 'ok');
    await expect(page.getByTestId(spot(2, 1))).toHaveAttribute('data-target', 'ok');
    await page.getByTestId(spot(1, 1)).click();
    await expect(page.getByTestId('garden-move-hint')).toHaveText(
      'Ostatní rostlinky by se pak nevešly. Ťukni na zelené políčko.',
    );
    await expect(page.locator('[data-testid^="garden-ghost-"]')).toHaveCount(0);
  });

  test('moving by keyboard: Enter on the green places, twice', async ({ page }) => {
    const api = await open(page, purse(bed([strawberry, plant('currant', 1, 0)], 2)));
    await page.goto('/1/me/garden');
    await page.getByTestId(at0(0, 0)).focus();
    await page.keyboard.press('Enter');
    await page.getByTestId('garden-move').focus();
    await page.keyboard.press('Enter');
    // The first place it can go has the focus.
    const first = page.getByTestId(spot(0, 1));
    await expect(first).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.getByTestId(spot(1, 0))).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId(spot(1, 0))).toHaveAttribute('data-preview', 'true');
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('garden-message')).toHaveText(
      'Přesazeno 🌱 Jedna rostlinka se posunula.',
    );
    await expect(page.getByTestId(at0(0, 0))).toHaveAttribute('data-seed', 'currant');
    await expect(page.getByTestId(at0(1, 0))).toHaveAttribute('data-seed', 'strawberry');
    expect(beyondStart(api)).toEqual([]);
  });

  test('a plant dragged by the mouse moves where it is let go; off the bed it stays', async ({
    page,
  }) => {
    const plants = [plant('lettuce', 0, 0), plant('carrot', 0, 1), plant('currant', 1, 0)];
    const api = await open(page, purse(bed(plants, 2)));
    await page.goto('/1/me/garden');
    const centre = async (testid: string, share = 0.5) => {
      // Where it stands once the world has its size (the scale follows the window).
      let b = (await page.getByTestId(testid).boundingBox())!;
      await expect(async () => {
        const now = (await page.getByTestId(testid).boundingBox())!;
        const same = now.x === b.x && now.y === b.y && now.width === b.width;
        b = now;
        expect(same).toBe(true);
      }).toPass({ intervals: [100, 100, 200] });
      return { x: b.x + b.width / 2, y: b.y + b.height * share };
    };
    const from = await centre(at0(0, 0));
    // Off the bed: nothing moves, and no menu opens.
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x, from.y - 200, { steps: 6 });
    await expect(page.getByTestId('garden-move-hint')).toHaveText('Pusť ji na zeleném políčku.');
    await page.mouse.up();
    await expect(page.getByTestId('garden-movebar')).toHaveCount(0);
    await expect(page.getByTestId('garden-dialog')).not.toBeVisible();
    await expect(page.getByTestId(at0(0, 0))).toHaveAttribute('data-seed', 'lettuce');
    // Onto the currant's top cell: the preview under the pointer, let go, moved.
    const to = await centre(at0(1, 0), 0.25);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 8 });
    await expect(page.getByTestId('garden-move-hint')).toHaveText('Pusť a rostlinky se posunou.');
    await expect(page.getByTestId(`garden-ghost-${BED}-0-0`)).toHaveAttribute(
      'data-seed',
      'currant',
    );
    await page.mouse.up();
    await expect(page.getByTestId('garden-message')).toHaveText(
      'Přesazeno 🌱 Ostatní rostlinky se posunuly.',
    );
    await expect(page.getByTestId(at0(1, 0))).toHaveAttribute('data-seed', 'lettuce');
    await expect(page.getByTestId('garden-dialog')).not.toBeVisible();
    // A short click still opens the menu.
    await page.getByTestId(at0(1, 0)).click();
    await expect(page.getByTestId('garden-move')).toBeVisible();
    expect(beyondStart(api)).toEqual([]);
  });

  test(
    'a finger held on a plant lifts it; a quick swipe pans instead',
    { tag: '@touch' },
    async ({ page }) => {
      const plants = [plant('lettuce', 0, 0), plant('carrot', 0, 1), plant('currant', 1, 0)];
      await open(page, purse(bed(plants, 2)));
      await page.goto('/1/me/garden');
      // Measured once the world has settled at its start place (under load it may still be scrolling there).
      await expect(page.getByTestId('world')).toHaveAttribute('data-place', 'flowerbed');
      await expect(page.getByTestId(at0(1, 0))).toBeInViewport();
      // Two reads in a row agree: it is not moving any more.
      let seen = '';
      await expect
        .poll(async () => {
          const now = JSON.stringify(await page.getByTestId(at0(0, 0)).boundingBox());
          const still = now === seen;
          seen = now;
          return still;
        })
        .toBe(true);
      const b = (await page.getByTestId(at0(0, 0)).boundingBox())!;
      const t = (await page.getByTestId(at0(1, 0)).boundingBox())!;
      const from = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
      const to = { x: t.x + t.width / 2, y: t.y + t.height / 4 };
      const cdp = await page.context().newCDPSession(page);
      const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', p?: { x: number; y: number }) =>
        cdp.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: p ? [{ x: Math.round(p.x), y: Math.round(p.y) }] : [],
        });
      await touch('touchStart', from);
      // Held still: lifted.
      await page.clock.runFor(400);
      await expect(page.getByTestId('garden-movebar')).toBeVisible();
      for (let i = 1; i <= 6; i++)
        await touch('touchMove', {
          x: from.x + ((to.x - from.x) * i) / 6,
          y: from.y + ((to.y - from.y) * i) / 6,
        });
      await expect(page.getByTestId('garden-move-hint')).toHaveText('Pusť a rostlinky se posunou.');
      await touch('touchEnd');
      await expect(page.getByTestId(at0(1, 0))).toHaveAttribute('data-seed', 'lettuce');
      await expect(page.getByTestId('garden-movebar')).toHaveCount(0);
      // A quick swipe from a plant pans the world; nothing is lifted.
      const viewport = page.getByTestId('world-viewport');
      const scrolled = () => viewport.evaluate((el) => el.scrollLeft + el.scrollTop);
      const before = await scrolled();
      const p = (await page.getByTestId(at0(1, 0)).boundingBox())!;
      const start = { x: p.x + p.width / 2, y: p.y + p.height / 2 };
      await touch('touchStart', start);
      for (let i = 1; i <= 6; i++)
        await touch('touchMove', { x: start.x - i * 50, y: Math.max(0, start.y - i * 50) });
      await page.clock.runFor(400);
      await touch('touchEnd');
      await expect(page.getByTestId('garden-movebar')).toHaveCount(0);
      // (Only a touch screen pans by touch; a desktop window has none.)
      if (await page.evaluate(() => navigator.maxTouchPoints > 0))
        await expect.poll(scrolled).not.toBe(before);
    },
  );

  test('fruit hangs on the plant: a tap picks it into the basket, then to the owl and a feeding place', async ({
    page,
  }) => {
    const currant = plant('currant', 0, 0, { growth: 4, produce: 2, cared: false });
    const api = await open(page, purse(bed([currant])));
    await page.goto('/1/me/garden');
    await page.getByTestId(`garden-fruit-${BED}-0-0-0`).click();
    await expect(page.getByTestId('garden-message')).toHaveText('Do košíku: 2× rybíz 🧺');
    const basket = page.getByTestId(`garden-basket-${BED}`);
    await expect(basket).toHaveAttribute('data-count', '2');
    await basket.click();
    // Food is only grown (owner, 2026-12-14): the owl eats from the basket.
    await page.getByTestId('garden-produce-currant').getByTestId('garden-give-owl').click();
    await expect(page.getByTestId('garden-message')).toContainText('Mňam, děkuju!');
    await expect(basket).toHaveAttribute('data-count', '1');
    // Into the bird feeder: the jay's berries, free from the basket.
    await basket.click();
    await page.getByTestId('garden-produce-currant').getByTestId('garden-give-bird-feeder').click();
    await expect(basket).toHaveAttribute('data-count', '0');
    expect(beyondStart(api)).toEqual([]);
    await playGame(page, api);
    expect(sent(api)[0].changes?.map((c) => c.kind)).toEqual([
      'harvest',
      'give-fruit',
      'basket-feeder',
    ]);
    // The owl ate (a meal for her fullness); the jay came with the game and ate the berries.
    expect(api.wallet().nest.meals.fed).toEqual({ currant: 1 });
    expect(animalsOf(api.wallet())).toMatchObject({ food: {}, visits: { jay: 1 } });
  });

  test('food from the basket in the bowl (no request) brings the hedgehog with the next game; three visits tame it', async ({
    page,
  }) => {
    const api = await open(
      page,
      purse(bed([], 1, { basket: { apple: 1 } }), animals({ hedgehog: TAME_VISITS - 1 })),
    );
    await page.goto('/1/me/garden?place=fence');
    await page.getByTestId('world-feeding-bowl').click();
    await expect(page.getByTestId('garden-food-apple')).toContainText('Ježek: 2 z 3');
    await expect(page.getByTestId('garden-food-apple')).toHaveAttribute('data-state', 'ok');
    // The badger's honey is not in the basket: where it comes from, never a price.
    await expect(page.getByTestId('garden-food-honey')).toHaveAttribute('data-state', 'grow');
    await expect(page.getByTestId('garden-grow-honey')).toHaveText('Med nosí včelky z úlu 🐝');
    await expect(page.getByTestId('garden-dialog')).not.toContainText('žalud');
    await page.getByTestId('garden-pour-apple').click();
    await expect(page.getByTestId('garden-message')).toContainText('Nasypáno!');
    expect(beyondStart(api)).toEqual([]);
    // Looking again: nobody comes without a game.
    await page.reload();
    await expect(page.getByTestId('world-animal-hedgehog')).toHaveCount(0);
    await playGame(page, api);
    expect(stored(api).basket).toEqual({});
    await page.goto('/1/me/garden?place=fence');
    await expect(page.getByTestId('world-animal-hedgehog')).toHaveAttribute(
      'aria-label',
      'Ježek: kamarád',
    );
    await expect(page.getByTestId('garden-message')).toContainText('Ježek je tvůj kamarád!');
    expect(animalsOf(api.wallet()).visits).toMatchObject({ hedgehog: TAME_VISITS });
    await page.goto('/1/me/friends');
    await expect(
      page.locator('[data-testid="album-sticker"][data-id="animal:hedgehog"]'),
    ).toHaveAttribute('data-state', 'known');
  });

  test('a tamed friend wishes: the bubble in the world, the gift from the basket only (no request)', async ({
    page,
  }) => {
    const wishes = { ...emptyWishes(), games: 4, made: 0, lastDay: null };
    const tree = plant('apple', 0, 0, { growth: 8, produce: 1 });
    const api = await open(
      page,
      purse(bed([tree], 2), { ...animals({ hedgehog: TAME_VISITS }), [WISHES.key]: wishes }),
    );
    await page.goto('/1/me/garden?place=fence');
    await expect(page.getByTestId('world-wish')).toHaveCount(0);
    await playGame(page, api);
    await page.goto('/1/me/garden?place=fence');
    const bubble = page.getByTestId('world-wish');
    await expect(bubble).toHaveAttribute('data-wish', 'hedgehog-apple');
    // Nothing in the basket: what to grow, never a price.
    await bubble.click();
    await expect(page.getByTestId('garden-wish-grow')).toHaveText('Vypěstuj: jabloň 🌱');
    await expect(page.getByTestId('garden-wish-basket')).toHaveCount(0);
    await expect(page.getByTestId('garden-dialog')).not.toContainText('žalud');
    await page.getByTestId('garden-close').click();
    // An apple picked into the basket: given from it.
    await page.goto('/1/me/garden');
    await page.getByTestId(`garden-fruit-${BED}-0-0-0`).click();
    await page.goto('/1/me/garden?place=fence');
    await page.getByTestId('world-wish').click();
    await page.getByTestId('garden-wish-basket').click();
    await expect(page.getByTestId('garden-message')).toContainText('Darováno');
    await expect(bubble).toHaveCount(0);
    expect(shops(api)).toBe(0);
    await playGame(page, api);
    expect(api.wallet().parts?.[WISHES.key]).toMatchObject({ fulfilled: ['hedgehog-apple'] });
  });

  test('a feeding place not built is a fence: locked says why, short says how many more; the bird feeder stands', async ({
    page,
  }) => {
    const api = await open(page, { ...purse(bed(), things([])), acorns: 5, games: 0 });
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/1/me/garden');
    await expect(page.getByTestId('world-feeding-bird-feeder')).toBeVisible();
    for (const id of ['krmelec', 'bowl', 'nut-bowl'])
      await expect(page.getByTestId(`world-feeding-${id}`)).toHaveCount(0);
    await expect(page.getByTestId('world-thing-bowl')).toHaveAttribute('data-state', 'locked');
    const krmelec = page.getByTestId('world-thing-krmelec');
    await expect(krmelec).toHaveAttribute('data-state', 'locked');
    await krmelec.click();
    await expect(page.getByTestId('garden-dialog').getByRole('heading')).toHaveText(
      '🔒 Krmelec: Odemkne se, až dohraješ 10 her.',
    );
    await page.getByTestId('garden-close').click();
    // The beehive waits for Louka.
    await page.getByTestId('world-thing-beehive').click();
    await expect(page.getByTestId('garden-dialog').getByRole('heading')).toHaveText(
      '🔒 Úl půjde postavit, až otevřeš louku.',
    );
    await page.getByTestId('garden-close').click();
    // The nut bowl: 6 acorns, 5 in the purse.
    const bowl = page.getByTestId('world-thing-nut-bowl');
    await expect(bowl).toHaveAttribute('data-state', 'short');
    await bowl.click();
    await expect(page.getByTestId('garden-message')).toHaveText(
      `${THINGS['nut-bowl'].name} za ${THINGS['nut-bowl'].price} žaludů. Ještě nasbírej 1.`,
    );
    expect(beyondStart(api)).toEqual([]);
  });

  test('the krmelec built for acorns after 10 games (one request); then its food', async ({
    page,
  }) => {
    const api = await open(page, { ...purse(bed(), things([])), games: 10 });
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/1/me/garden');
    const fence = page.getByTestId('world-thing-krmelec');
    await expect(fence).toHaveAttribute('data-state', 'buy');
    await expect(fence).toHaveAccessibleName(/^Krmelec: postavit za 15/);
    await fence.click();
    await expect(page.getByTestId('garden-dialog').getByRole('heading')).toHaveText(
      'Postavit krmelec za 15 žaludů?',
    );
    await page.getByTestId('garden-yes').click();
    await expect(page.getByTestId('garden-message')).toHaveText(DONE_TEXT.build);
    await expect(fence).toHaveCount(0);
    expect(shops(api)).toBe(1);
    expect(thingsOf(api.wallet()).built).toEqual(['krmelec']);
    expect(api.wallet().acorns).toBe(100 - THINGS.krmelec.price);
    await page.getByTestId('world-feeding-krmelec').click();
    await expect(page.getByTestId('garden-food-hay')).toBeVisible();
  });

  test('the beehive opens once Louka is open; its honey waits in the hive until collected', async ({
    page,
  }) => {
    const louka = {
      ...emptyGarden(),
      areas: { [BED]: { columns: 1, plants: [] }, meadow: { columns: 1, plants: [] } },
      // The next game is the 4th: honey.
      games: 3,
    };
    const api = await open(page, purse(louka, things([])));
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/1/me/garden');
    await expect(page.getByTestId('world-beehive')).toHaveCount(0);
    const hive = page.getByTestId('world-thing-beehive');
    await expect(hive).toHaveAttribute('data-state', 'buy');
    await hive.click();
    await expect(page.getByTestId('garden-dialog').getByRole('heading')).toHaveText(
      'Postavit úl za 20 žaludů?',
    );
    await page.getByTestId('garden-yes').click();
    await expect(page.getByTestId('world-beehive')).toBeVisible();
    await expect(hive).toHaveAttribute('data-state', 'open');
    // Empty: the bees are at work, nothing to collect.
    await expect(hive).toHaveAttribute('data-honey', '0');
    await hive.click();
    await expect(page.getByTestId('garden-hive-honey')).toHaveText(
      'Včelky zatím nosí med, přijď po další hře',
    );
    await expect(page.getByTestId('garden-yes')).toHaveCount(0);
    await page.getByTestId('garden-close').click();
    expect(shops(api)).toBe(1);
    await playGame(page, api);
    // Owner, 2026-12-14: the honey waits in the hive (up to 5), not in the basket.
    expect(stored(api).basket).toEqual({});
    await page.goto('/1/me/garden');
    await expect(hive).toHaveAttribute('data-honey', '1');
    await expect(hive).toContainText('1');
    await hive.click();
    await expect(page.getByTestId('garden-hive-honey')).toHaveText('V úlu je med: 1 z 5');
    await expect(page.getByTestId('garden-yes')).toHaveText('🍯 Sebrat med (1)');
    await page.getByTestId('garden-yes').click();
    await expect(page.getByTestId('garden-message')).toHaveText('Do košíku: 1× med 🍯');
    await expect(hive).toHaveAttribute('data-honey', '0');
    await page.getByTestId(`garden-basket-${BED}`).click();
    await expect(page.getByTestId('garden-produce-honey')).toBeVisible();
    // Collecting asks nothing: it rides with the next batch.
    expect(shops(api)).toBe(1);
    await page.getByTestId('garden-close').click();
    await playGame(page, api);
    expect(
      sent(api)
        .flatMap((b) => b.changes ?? [])
        .map((c) => c.kind),
    ).toEqual(['collect-honey']);
    expect(stored(api).basket).toEqual({ honey: 1 });
  });

  test('no friend yet: no wish, however many games', async ({ page }) => {
    const wishes = { ...emptyWishes(), games: 9 };
    const api = await open(page, purse(bed(), { ...animals({ deer: 1 }), [WISHES.key]: wishes }));
    await playGame(page, api);
    await page.goto('/1/me/garden');
    await expect(page.getByTestId('world-wish')).toHaveCount(0);
    expect(api.wallet().parts?.[WISHES.key]).toMatchObject({ open: null });
  });

  for (const [width, height] of [
    [360, 740],
    [844, 390],
    [1280, 800],
  ])
    test(
      `the world fits ${width} × ${height}: no sideways page scroll, finger-sized controls`,
      { tag: '@touch' },
      async ({ page }) => {
        const full = bed([strawberry, plant('currant', 1, 0), plant('apple', 2, 0)], 4, {
          weeds: [
            { area: BED, col: 0, row: 1, at: 4 },
            { area: BED, col: 1, row: 0, at: 8 },
          ],
          basket: { carrot: 3 },
        });
        await open(page, purse(full, animals({ hedgehog: TAME_VISITS })));
        await page.setViewportSize({ width, height });
        await page.goto('/1/me/garden');
        await expect(page.getByTestId(`garden-bed-${BED}`)).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(
          0,
        );
        const world = (await page.getByTestId('world').boundingBox())!;
        expect(world.y + world.height).toBeLessThanOrEqual(height + 1);
        await expect(page.getByTestId(`garden-can-${BED}`)).toBeInViewport();
        await expect(page.getByTestId(`garden-basket-${BED}`)).toBeInViewport();
        for (const control of await page
          .locator(
            `[data-testid="garden-can-${BED}"], [data-testid="garden-basket-${BED}"], [data-testid^="world-sign-"]`,
          )
          .all()) {
          const box = (await control.boundingBox())!;
          const id = await control.getAttribute('data-testid');
          expect(Math.min(box.width, box.height), id!).toBeGreaterThanOrEqual(44);
        }
        for (const control of await page
          .locator('[data-testid^="garden-cell-"], [data-testid^="garden-plant-"]')
          .all()) {
          const box = (await control.boundingBox())!;
          const id = await control.getAttribute('data-testid');
          expect(Math.min(box.width, box.height), id!).toBeGreaterThanOrEqual(44);
        }
        await expect(page.locator('body')).not.toContainText(/Koupit|[Oo]bchod/);
        await page.goto('/1/me');
        await expect(page.getByTestId('me-tile-world')).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(
          0,
        );
      },
    );
});

test.describe('signs in motion', () => {
  test.use({ storage: LOGGED_IN, reducedMotion: 'no-preference' });

  test('a tapped sign: the signs step away while the world pans, no new name over the old place', async ({
    page,
  }) => {
    await open(page, purse(bed([strawberry], 2)));
    await page.setViewportSize({ width: 390, height: 740 });
    await page.goto('/1/me/garden');
    await expect(page.getByTestId('world-here')).toHaveText('Záhonek');
    // Every frame: the left sign's name and whether the signs show.
    await page.evaluate(() => {
      const w = window as unknown as { seen: string[] };
      w.seen = [];
      const look = () => {
        const signs = document.querySelector('[data-testid="world-signs"]');
        const name = document.querySelector('[data-testid="world-sign-left"]')?.textContent?.trim();
        const shown = signs !== null && getComputedStyle(signs).opacity === '1';
        const now = shown ? `${name}` : 'away';
        if (w.seen.at(-1) !== now) w.seen.push(now);
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    });
    await page.getByTestId('world-sign-right').click();
    await expect(page.getByTestId('world-here')).toHaveText('U plotu');
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { seen: string[] }).seen))
      .toEqual(['← Hnízdo', 'away', '← Záhonek']);
  });
});
