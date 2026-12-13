import type { Page } from '@playwright/test';
import { emptyGarden, type GardenState, type Plant } from '../../src/lib/garden/garden';
import { emptyWishes } from '../../src/lib/nest/wishes';
import { gardenOf, WISHES } from '../../src/lib/economy/yard';
import type { WalletFile } from '../../src/lib/economy/wallet';
import { fakeApi, LOGGED_IN, PROFILE, PROGRESS, wallet, type FakeApi } from '../accounts-fake';
import { expect, test } from '../fixtures';
import { answerQuiz, expectRound, skipPause } from '../play';

/**
 * The garden, the feeder and the friends' wishes (docs/plans/accounts.md, F6b
 * and "Garden v2") against the fake API: all of it lives in the account's
 * wallet. Sowing, a column, an area, food and gifts are one request each
 * (POST /api/shop); moving, pulling out, picking and giving from the basket
 * ride with the next results batch; just looking asks nothing beyond the app
 * start. Games bring sunshine, weeds, the visitor and wishes through the same
 * ledger lines as on the API.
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
/** Only math facts known: every weed is a Příklady question. */
const MATH_KNOWN = {
  ...STORED,
  items: {
    ...STORED.items,
    'en:bag:en-cs': item(2),
    'en:book:cs-en': item(2),
    'math:7-2': item(4),
  },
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
const daisy = plant('daisy', 0, 0);
/** The grade the specs play in; its area is the Záhonek. */
const GRADE = '1';
const BED = 'flowerbed';
/** A garden with the Záhonek open (1 column unless said) and these plants. */
const bed = (plants: Plant[] = [], columns = 1, more: Partial<GardenState> = {}): GardenState => ({
  ...emptyGarden(),
  areas: { [BED]: { columns, plants } },
  ...more,
});
/** A wallet of 100 acorns with this garden (and anything else in its parts). */
function purse(
  garden: GardenState = bed(),
  parts: Record<string, unknown> = {},
  friends: string[] = [],
): WalletFile {
  const w = wallet({ acorns: 100 });
  const nest = { ...w.nest, owned: [...w.nest.owned, ...friends] };
  return { ...w, nest, parts: { ...w.parts, garden, ...parts } };
}
/** What this device last showed of the garden (the "Od minule" lines count from it). */
const seenGarden = (games: number, weeds = 0) => ({
  'hrave-uceni:yard-seen': JSON.stringify({
    login: PROFILE.login,
    gardens: { garden: { games, weeds, fruit: 0 } },
  }),
});
const stored = (api: FakeApi) => gardenOf(api.wallet());
const cell = (col: number, row: number) => `garden-cell-${BED}-${col}-${row}`;
const at0 = (col: number, row: number) => `garden-plant-${BED}-${col}-${row}`;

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

test.describe('logged out', () => {
  test('no garden or feeder: their pages go to the grade, nothing is asked', async ({ page }) => {
    const api = await fakeApi(page);
    for (const url of ['/1/me/garden', '/1/me/feeder', '/1/math/garden', '/1/english/garden']) {
      await page.goto(url);
      await expect(page).toHaveURL('/1');
    }
    expect(api.calls()).toEqual([]);
  });
});

test.describe('logged in', () => {
  test.use({ storage: LOGGED_IN });

  test('the header on every page: its title, the acorns, back one level up', async ({ page }) => {
    await open(page, purse());
    const header = async (title: string, back: string, balance: boolean) => {
      await expect(page.getByTestId('header-title')).toHaveText(new RegExp(`${title}$`));
      await expect(page.getByTestId('header-back')).toHaveAttribute('href', back);
      await expect(page.getByTestId('header-balance')).toHaveCount(balance ? 1 : 0);
      if (balance) await expect(page.getByTestId('header-balance')).toHaveText('100 žaludů');
      // The only way back is the header's.
      await expect(page.getByRole('link', { name: /Zpět|Domů|⬅/ })).toHaveCount(1);
    };
    await page.goto('/1/me/garden');
    await header('Zahrádka', '/1/me/nest', true);
    await page.goto('/1/me/feeder');
    await header('Krmítko', '/1/me/nest', true);
    await page.getByTestId('header-back').click();
    await expect(page).toHaveURL('/1/me/nest');
    await header('Hnízdo', '/1/me', true);
    await page.getByTestId('header-back').click();
    await expect(page).toHaveURL('/1/me');
    await header('Můj pokrok', '/1', false);
    // Logging out is in the menu only; the way for the parent stays.
    await expect(page.getByTestId('me-logout')).toHaveCount(0);
    await expect(page.getByTestId('me-parent')).toBeVisible();
    await page.getByTestId('header-back').click();
    await expect(page).toHaveURL('/1');
    await expect(page.getByTestId('header-back')).toHaveCount(0);
  });

  test('just looking asks nothing: only the app start', async ({ page }) => {
    const api = await open(page, purse());
    await page.goto('/1/me');
    await expect(page.getByTestId('me-garden-what')).toHaveText('Sázej a zalévej 🌱');
    await page.getByTestId('me-garden').click();
    await expect(page.getByTestId(`garden-area-${BED}`)).toHaveAttribute('data-columns', '1');
    await page.getByTestId(cell(0, 0)).click();
    await expect(page.getByTestId('garden-dialog')).toBeVisible();
    await page.getByTestId('garden-cancel').click();
    await page.getByTestId('garden-feeder').click();
    await expect(page).toHaveURL('/1/me/feeder');
    await expect(page.getByTestId('feeder-guest')).toHaveText('Dnes tu zatím nikdo není');
    await page.getByTestId('feeder-album').click();
    await expect(page.getByTestId('album-page')).toHaveAttribute('data-page', 'nest-visits');
    await expect(page.getByTestId('album-page-count')).toHaveText('7 nálepek');
    // Visitors are reached or not yet: a two-item legend, never the learning one.
    const legend = page.getByTestId('album-legend').getByRole('listitem');
    await expect(legend).toContainText(['Ještě nepřišel', 'Už tu byl']);
    await expect(legend).toHaveCount(2);
    await expect(page.getByTestId('album-page')).not.toContainText(/Učím se|Odvážlivec|Zopakovat/);
    await page.goto('/1/me/album');
    await expect(page.getByTestId('album-nest')).toBeVisible();
    await page.goto('/1/me/nest');
    await expect(page.getByTestId('nest-garden')).toHaveAttribute('href', '/1/me/garden');
    await expect(page.getByTestId('nest-feeder')).toHaveAttribute('href', '/1/me/feeder');
    expect(beyondStart(api)).toEqual([]);
  });

  test('the first area is free with the first game: the Záhonek, 1 column', async ({ page }) => {
    const api = await open(page, purse(emptyGarden()));
    await page.goto('/1/me/garden');
    await expect(page.getByTestId('garden-first')).toContainText('🌷 Záhonek');
    await page.goto('/1/english/unit1/quiz');
    await answerQuiz(page, 3);
    await expect(page).toHaveURL(/\/1\/english\/unit1\/results/);
    await expect.poll(() => results(api)).toBe(1);
    await page.goto('/1/me/garden');
    await expect(page.getByTestId(`garden-area-${BED}`)).toHaveAttribute('data-state', 'open');
    await expect(page.getByTestId(`garden-area-${BED}`)).toHaveAttribute('data-columns', '1');
    await expect(page.getByTestId(`garden-bed-${BED}`).getByRole('button')).toHaveCount(2);
    // Grade 2's Louka waits for its album; nothing was bought.
    await expect(page.getByTestId('garden-area-lock-meadow')).toContainText('2. třídy');
    expect(stored(api).areas).toEqual({ [BED]: { columns: 1, plants: [] } });
    expect(shops(api)).toBe(0);
  });

  test('sow (one request), then water by keyboard: one round of 5 across subjects, one batch, the flower blooms', async ({
    page,
  }) => {
    const api = await open(page, purse());
    await page.goto('/1/me/garden');
    await expect(page.getByTestId('header-balance')).toHaveText('100 žaludů');
    // Sowing: pick a seed, see where it grows, confirm with its price.
    await page.getByTestId(cell(0, 1)).click();
    await page.getByTestId('garden-pick-daisy').click();
    await expect(page.getByTestId('garden-dialog').getByRole('heading')).toHaveText(
      'Zasadit sedmikrásku za 2 žaludy?',
    );
    await expect(page.locator('[data-testid="garden-where"] [data-here="true"]')).toHaveCount(1);
    await page.getByTestId('garden-yes').click();
    await expect(page.getByTestId('header-balance')).toHaveText('98 žaludů');
    await expect(page.getByTestId(at0(0, 1))).toHaveAttribute('data-stage', 'seed');
    expect(beyondStart(api)).toEqual(['POST /api/shop']);
    expect(api.wallet().acorns).toBe(98);

    // One can for the grade: a round of 5 across English and math, by keyboard.
    await page.getByTestId('garden-water').click();
    await expect(page).toHaveURL('/1/me/garden/water');
    await expect(page.getByTestId('header-back')).toHaveAttribute('href', '/1/me/garden');
    const subjects = await water(page, 5, { wrong: [2] });
    // Both subjects wait (weak items in each): both are asked, one after another, never 3 in a row.
    expect(new Set(subjects)).toEqual(new Set(['english', 'math']));
    for (let i = 2; i < subjects.length; i++)
      expect(new Set(subjects.slice(i - 2, i + 1)).size).toBeGreaterThan(1);
    await expect(page.getByTestId('garden-done-title')).toHaveText('Zalito! 💧');
    // One batch: a game per subject, the same round, the answers each in its own.
    await expect.poll(() => results(api)).toBe(1);
    expect(sent(api)).toHaveLength(1);
    const games = sentGames(api);
    expect(games.map((g) => g.game).sort()).toEqual(['english:quiz', 'math:problems']);
    for (const g of games) {
      expect(g).toMatchObject({ variant: 'garden', grade: '1', finished: true });
      expect(g.round).toBe(games[0].round);
      expect(g.answers).toHaveLength(subjects.filter((s) => g.game.startsWith(s)).length);
    }
    expect(games.flatMap((g) => g.answers).filter((a) => !a.right)).toHaveLength(1);

    await page.getByTestId('garden-done-back').click();
    await expect(page).toHaveURL('/1/me/garden');
    await expect(page.getByTestId(at0(0, 1))).toHaveAttribute('data-stage', 'grown');
    await expect(page.getByTestId('garden-water-level')).toHaveAttribute('data-water', '0');
    // The API made the same garden from the same lines.
    expect(stored(api)).toMatchObject({ water: 0, games: 0 });
    expect(stored(api).areas[BED]!.plants[0]).toMatchObject({ seed: 'daisy', growth: 2 });
    // The round was the garden's own: no sunshine for it.
    await expect(page.getByTestId('garden-message')).toHaveCount(0);
    expect(beyondStart(api)).toEqual(['POST /api/shop', 'POST /api/results']);
  });

  test('column 2 is locked until the first sticker, then bought (one request)', async ({
    page,
  }) => {
    // One fact learnt, not known yet: no sticker in grade 1's album.
    const learning = { ...PROGRESS, items: { 'math:3+4': item(3) }, best: {}, recent: [] };
    const api = await open(page, purse(), learning);
    await page.goto('/1/me/garden');
    const column = page.getByTestId(`garden-column-${BED}`);
    await expect(column).toHaveAttribute('data-state', 'locked');
    await expect(column).toContainText('🔒');
    const rule = page.getByTestId(`garden-column-rule-${BED}`);
    await expect(rule).toHaveText(
      '🔒 Další sloupeček: Otevře se, až v albu 1. třídy získáš první nálepku.',
    );
    await expect(page.getByTestId(`garden-widen-${BED}`)).toHaveCount(0);
    // Watering asks it; right, it reaches "umím": the first sticker.
    await page.getByTestId('garden-water').click();
    await water(page, 1);
    await page.getByTestId('garden-done-back').click();
    await expect(column).toHaveAttribute('data-state', 'buy');
    const before = Number(await page.getByTestId('header-balance').getAttribute('data-balance'));
    await page.getByTestId(`garden-widen-${BED}`).click();
    await expect(page.getByTestId('garden-dialog').getByRole('heading')).toHaveText(
      'Rozšířit záhon za 5 žaludů?',
    );
    await page.getByTestId('garden-yes').click();
    await expect(page.getByTestId(`garden-area-${BED}`)).toHaveAttribute('data-columns', '2');
    await expect(page.getByTestId('header-balance')).toHaveAttribute(
      'data-balance',
      String(before - 5),
    );
    // The third waits for a whole album page.
    await expect(column).toHaveAttribute('data-state', 'locked');
    await expect(rule).toContainText('doplníš celou stránku');
    expect(shops(api)).toBe(1);
    expect(stored(api).areas[BED]!.columns).toBe(2);
  });

  test('a tree needs 2 × 2: not in one column, in two it takes four cells', async ({ page }) => {
    const api = await open(page, purse(bed([daisy], 2)));
    await page.goto('/1/me/garden');
    // Column 1 is half taken: no room for the cherry.
    await page.getByTestId(cell(1, 0)).click();
    const cherry = page.getByTestId('garden-seed-cherry');
    await expect(cherry).toHaveAttribute('data-state', 'nofit');
    await expect(cherry).toContainText('Sem se nevejde');
    await expect(cherry).toContainText('2 × 2');
    // A bush takes the free column.
    await expect(page.getByTestId('garden-seed-lavender')).toHaveAttribute('data-state', 'buy');
    await page.getByTestId('garden-cancel').click();
    // Pull the daisy out (free), then the cherry fits from any cell.
    await page.getByTestId(at0(0, 0)).click();
    await page.getByTestId('garden-remove').click();
    await page.getByTestId('garden-yes').click();
    await page.getByTestId(cell(1, 1)).click();
    await page.getByTestId('garden-pick-cherry').click();
    await expect(page.locator('[data-testid="garden-where"] [data-here="true"]')).toHaveCount(4);
    await page.getByTestId('garden-yes').click();
    const tree = page.getByTestId(at0(0, 0));
    await expect(tree).toHaveAttribute('data-kind', 'tree');
    await expect(page.getByTestId(`garden-bed-${BED}`).getByRole('button')).toHaveCount(1);
    // It spans both columns and both rows of the bed.
    const box = (await tree.boundingBox())!;
    const bedBox = (await page.getByTestId(`garden-bed-${BED}`).boundingBox())!;
    expect(box.width).toBeCloseTo(bedBox.width, 0);
    expect(box.height).toBeCloseTo(bedBox.height, 0);
    expect(shops(api)).toBe(1);
    expect(stored(api).areas[BED]!.plants).toEqual([plant('cherry', 0, 0)]);
  });

  test(
    'water by touch: one round across the subjects, one batch',
    { tag: '@touch' },
    async ({ page }) => {
      const api = await open(page, purse(bed([daisy])));
      await page.goto('/1/me/garden');
      await page.getByTestId('garden-water').click();
      await expect(page).toHaveURL('/1/me/garden/water');
      await water(page, 5, { wrong: [3], touch: true });
      await expect(page.getByTestId('garden-done-title')).toHaveText('Zalito! 💧');
      await expect.poll(() => results(api)).toBe(1);
      const games = sentGames(api);
      expect(games.every((g) => g.variant === 'garden' && g.round === games[0].round)).toBe(true);
      expect(games.flatMap((g) => g.answers)).toHaveLength(5);
      await page.getByTestId('garden-done-back').click();
      await expect(page.getByTestId(at0(0, 0))).toHaveAttribute('data-stage', 'grown');
      expect(results(api)).toBe(1);
    },
  );

  test('nothing played: the watering page goes back to the garden', async ({ page }) => {
    await open(page, purse(), { ...PROGRESS, items: {}, best: {}, recent: [] });
    await page.goto('/1/me/garden/water');
    await expect(page).toHaveURL('/1/me/garden');
  });

  test.describe('since last time', () => {
    test.use({ storage: { ...LOGGED_IN, ...seenGarden(0) } });

    test('sunshine and weeds came with games, never by time', async ({ page }) => {
      await open(page, purse(bed([{ ...daisy, growth: 2 }], 1, { games: 4, weeds: 1 })));
      await page.goto('/1/me/garden');
      await expect(page.getByTestId('garden-message')).toHaveText(
        'Od minule 4× zasvítilo sluníčko ☀️, vyrostl plevel 🌿',
      );
      await expect(page.getByTestId(at0(0, 0))).toHaveAttribute('data-stage', 'grown');
      await expect(page.getByTestId('garden-weeds').getByRole('link')).toHaveCount(1);
      // A day later and nothing played: nothing changes, nothing is news.
      await page.clock.setSystemTime(new Date(2026, 11, 10, 12));
      await page.reload();
      await expect(page.getByTestId('garden-weeds').getByRole('link')).toHaveCount(1);
      await expect(page.getByTestId('garden-message')).toHaveCount(0);
    });
  });

  test('a new device shows the garden as it is, with no burst of old news', async ({ page }) => {
    await open(page, purse(bed([], 1, { games: 40, weeds: 3 })));
    await page.goto('/1/me/garden');
    await expect(page.getByTestId('garden-weeds').getByRole('link')).toHaveCount(3);
    await expect(page.getByTestId('garden-message')).toHaveCount(0);
    await page.goto('/1/me');
    await expect(page.getByTestId('me-garden-what')).toHaveText('Vyrostl plevel 🌿');
  });

  test('a game played brings sunshine to the garden', async ({ page }) => {
    const api = await open(page, purse(bed([daisy])));
    await page.goto('/1/english/unit1/quiz');
    await answerQuiz(page, 3);
    await expect(page).toHaveURL(/\/1\/english\/unit1\/results/);
    await expect.poll(() => results(api)).toBe(1);
    await page.goto('/1/me/garden');
    await expect(page.getByTestId(at0(0, 0))).toHaveAttribute('data-stage', 'sprout');
    expect(stored(api)).toMatchObject({ games: 1 });
  });

  test('right pulls a weed, wrong leaves it: "Zkusíme to příště"', async ({ page }) => {
    const api = await open(page, purse(bed([], 1, { weeds: 2 })), MATH_KNOWN);
    await page.goto('/1/me/garden');
    const weeds = page.getByTestId('garden-weeds').getByRole('link');
    await expect(weeds).toHaveCount(2);
    const first = (await page.getByTestId('garden-weed-0').getAttribute('data-item'))!;
    await page.getByTestId('garden-weed-0').click();
    await expect(page).toHaveURL(`/1/math/garden?weed=${encodeURIComponent(first)}`);
    await expectRound(page, 1, 1);
    await solve(page);
    await expect(page.getByTestId('garden-done-title')).toHaveText('Plevel je pryč! 🌿');
    await page.getByTestId('garden-done-back').click();
    await expect(weeds).toHaveCount(1);

    await page.getByTestId('garden-weed-0').click();
    await solve(page, { wrongFirst: true });
    await expect(page.getByTestId('garden-done-title')).toHaveText('Zkusíme to příště 🌱');
    await expect(page.getByTestId('garden-done')).not.toContainText(/neumíš|chyb|prohrál/i);
    await page.getByTestId('garden-done-back').click();
    await expect(weeds).toHaveCount(1);
    // The first round went at once; the second rides with the next batch.
    expect(results(api)).toBe(1);
    expect(sentGames(api)[0]).toMatchObject({
      game: 'math:problems',
      variant: 'garden-weed',
      answers: [{ item: first, right: true }],
    });
    expect(stored(api)).toMatchObject({ weeds: 1 });
    // A weed that is not up leads back to the garden.
    await page.goto(`/1/math/garden?weed=${encodeURIComponent('math:1+1')}`);
    await expect(page).toHaveURL('/1/me/garden');
  });

  test('moving and pulling out ask nothing: they ride with the next batch', async ({ page }) => {
    const api = await open(page, purse(bed([daisy, plant('tulip', 1, 0)], 2)));
    await page.goto('/1/me/garden');
    await page.getByTestId(at0(0, 0)).click();
    await page.getByTestId('garden-move').click();
    await expect(page.getByTestId(at0(0, 0))).toHaveClass(/is-chosen/);
    await page.getByTestId(cell(1, 1)).click();
    await expect(page.getByTestId('garden-message')).toHaveText('Přesazeno 🌱');
    await expect(page.getByTestId(at0(1, 1))).toHaveAttribute('data-seed', 'daisy');
    await page.getByTestId(at0(1, 0)).click();
    await page.getByTestId('garden-remove').click();
    await page.getByTestId('garden-yes').click();
    await expect(page.getByTestId(cell(1, 0))).toBeVisible();
    expect(beyondStart(api)).toEqual([]);
    // Still there after a reload (the queue is stored; leaving the page may beacon them),
    // and the next game takes them along at the latest.
    await page.reload();
    await expect(page.getByTestId(at0(1, 1))).toHaveAttribute('data-seed', 'daisy');
    await page.goto('/1/english/unit1/quiz');
    await answerQuiz(page, 3);
    await expect.poll(() => results(api)).toBe(1);
    expect(sent(api)[0].changes?.map((c) => c.kind)).toEqual(['move-plant', 'remove-plant']);
    expect(sent(api)[0].changes?.every((c) => c.grade === GRADE)).toBe(true);
    await expect
      .poll(() => stored(api).areas[BED]!.plants)
      .toEqual([expect.objectContaining({ seed: 'daisy', col: 1, row: 1 })]);
  });

  test('a full bed: moving swaps a bush with a column of flowers; a flower cannot split the bush', async ({
    page,
  }) => {
    const full = bed([daisy, plant('tulip', 0, 1), plant('lavender', 1, 0)], 2);
    const api = await open(page, purse(full));
    await page.goto('/1/me/garden');
    // A flower: the other flower is a place to swap with, the bush is not (grey, why).
    await page.getByTestId(at0(0, 0)).click();
    await page.getByTestId('garden-move').click();
    await expect(page.getByTestId(at0(0, 1))).toHaveAttribute('data-target', 'ok');
    const bush = page.getByTestId(at0(1, 0));
    await expect(bush).toHaveAttribute('data-target', 'no');
    await expect(bush).toHaveClass(/is-off/);
    await bush.click();
    await expect(page.getByTestId('garden-message')).toHaveText(
      'Rozdělila by jinou rostlinku. Ťukni na jiné místo.',
    );
    await page.getByTestId('garden-move-cancel').click();
    // The bush onto the column of two flowers: they swap, keeping their rows.
    await bush.click();
    await page.getByTestId('garden-move').click();
    await expect(page.getByTestId(at0(0, 0))).toHaveAttribute('data-target', 'ok');
    await page.getByTestId(at0(0, 1)).click();
    await expect(page.getByTestId('garden-message')).toHaveText('Prohozeno 🌱');
    await expect(page.getByTestId(at0(0, 0))).toHaveAttribute('data-seed', 'lavender');
    await expect(page.getByTestId(at0(1, 0))).toHaveAttribute('data-seed', 'daisy');
    await expect(page.getByTestId(at0(1, 1))).toHaveAttribute('data-seed', 'tulip');
    expect(beyondStart(api)).toEqual([]);
    // The next game takes the change along; the API applies the same swap.
    await page.goto('/1/english/unit1/quiz');
    await answerQuiz(page, 3);
    await expect.poll(() => results(api)).toBe(1);
    expect(sent(api)[0].changes?.map((c) => c.kind)).toEqual(['move-plant']);
    await expect
      .poll(() =>
        stored(api)
          .areas[BED]!.plants.map((p) => `${p.seed}@${p.col},${p.row}`)
          .sort(),
      )
      .toEqual(['daisy@1,0', 'lavender@0,0', 'tulip@1,1']);
  });

  test('harvest into the basket, then to the owl, a wish and the feeder: no acorns, no request', async ({
    page,
  }) => {
    const wishes = {
      ...emptyWishes(),
      made: 1,
      open: { id: 'snail-carrot', day: '2026-12-09' },
      lastDay: '2026-12-09',
    };
    const carrots = plant('carrot', 0, 0, { growth: 4, produce: 3, cared: true });
    const api = await open(page, purse(bed([carrots]), { [WISHES.key]: wishes }, ['snail']));
    await page.goto('/1/me/garden');
    await page.getByTestId(at0(0, 0)).click();
    await page.getByTestId('garden-harvest').click();
    await expect(page.getByTestId('garden-message')).toHaveText('Do košíku: 3 🥕');
    const basket = page.getByTestId('garden-produce-carrot');
    await expect(basket).toHaveAttribute('data-count', '3');
    // To the owl.
    await basket.click();
    await page.getByTestId('garden-give-owl').click();
    await expect(page.getByTestId('garden-message')).toHaveText('Sova: Mňam, děkuju!');
    await expect(basket).toHaveAttribute('data-count', '2');
    // To the snail's wish, free from the basket.
    await basket.click();
    await page.getByTestId('garden-give-wish').click();
    await expect(page.getByTestId('garden-message')).toContainText('Šnek má radost!');
    await expect(basket).toHaveAttribute('data-count', '1');
    // Into the feeder, on the feeder's page.
    await page.getByTestId('garden-feeder').click();
    await expect(page.getByTestId('feeder-wish')).toHaveAttribute('data-wish', '');
    await page.getByTestId('feeder-basket-carrot').click();
    await expect(page.getByTestId('feeder-food')).toHaveAttribute('data-food', 'carrot');
    await expect(page.getByTestId('header-balance')).toHaveText('100 žaludů');
    expect(beyondStart(api)).toEqual([]);
    await page.goto('/1/english/unit1/quiz');
    await answerQuiz(page, 3);
    await expect.poll(() => results(api)).toBe(1);
    expect(sent(api)[0].changes?.map((c) => c.kind)).toEqual([
      'harvest',
      'give-fruit',
      'basket-gift',
      'basket-feeder',
    ]);
    await expect.poll(() => stored(api).basket).toEqual({});
    expect(api.wallet().parts?.[WISHES.key]).toMatchObject({ fulfilled: ['snail-carrot'] });
    expect(shops(api)).toBe(0);
  });

  test('food in the feeder (one request) brings its visitor with the next game; a sticker', async ({
    page,
  }) => {
    const api = await open(page, purse(), STORED);
    await page.goto('/1/me/feeder');
    await expect(page.getByTestId('feeder-food-apple')).toContainText('Ježek');
    await page.getByTestId('feeder-buy-apple').click();
    await expect(page.getByTestId('feeder-confirm').getByRole('heading')).toHaveText(
      'Dát do krmítka jablíčko za 2 žaludy?',
    );
    await page.getByTestId('feeder-yes').click();
    await expect(page.getByTestId('header-balance')).toHaveText('98 žaludů');
    await expect(page.getByTestId('feeder-food')).toHaveAttribute('data-food', 'apple');
    await expect(page.getByTestId('feeder-food-seeds')).toHaveAttribute('data-state', 'full');
    expect(shops(api)).toBe(1);
    // Looking again: nobody comes without a game.
    await page.reload();
    await expect(page.getByTestId('feeder-guest')).toHaveAttribute('data-guest', '');

    await page.goto('/1/english/unit1/quiz');
    await answerQuiz(page, 3);
    await expect(page).toHaveURL(/\/1\/english\/unit1\/results/);
    await expect.poll(() => results(api)).toBe(1);
    await page.goto('/1/me/feeder');
    await expect(page.getByTestId('feeder-guest')).toHaveText('Dnes je u hnízda: Ježek 🦔');
    await expect(page.getByTestId('feeder-message')).toHaveText(
      'Přiťapal ježek! Nová nálepka v albu 📒',
    );
    await expect(page.getByTestId('feeder-food')).toHaveAttribute('data-food', '');
    await page.getByTestId('feeder-album').click();
    await expect(page.getByTestId('album-page-count')).toHaveText('1 z 7');
    // The next day it has gone home; its sticker stays.
    await page.clock.setSystemTime(new Date(2026, 11, 10, 9));
    await page.goto('/1/me/feeder');
    await expect(page.getByTestId('feeder-guest')).toHaveAttribute('data-guest', '');
    expect(results(api)).toBe(1);
    expect(shops(api)).toBe(1);
  });

  test('only owned friends wish: none owned, a calm line and no stored stranger', async ({
    page,
  }) => {
    // A hare's wish stored before the rule: the hare is no friend of the nest.
    const wishes = {
      ...emptyWishes(),
      made: 1,
      open: { id: 'hare-carrot', day: '2026-12-09' },
      lastDay: '2026-12-09',
    };
    const api = await open(page, purse(bed(), { [WISHES.key]: wishes }));
    await page.goto('/1/me/feeder');
    await expect(page.getByTestId('feeder-wish')).toHaveAttribute('data-wish', '');
    await expect(page.getByTestId('feeder-no-friend')).toHaveText(
      'Až budeš mít kamaráda, občas si o něco řekne 🐭',
    );
    expect(beyondStart(api)).toEqual([]);
  });

  test('an open wish: the gift is one request, joy and a sticker', async ({ page }) => {
    const wishes = {
      ...emptyWishes(),
      made: 2,
      open: { id: 'snail-lettuce', day: '2026-12-09' },
      fulfilled: ['ladybird-flower'],
      lastDay: '2026-12-09',
    };
    const api = await open(page, purse(bed(), { [WISHES.key]: wishes }, ['ladybird', 'snail']));
    await page.goto('/1/me/feeder');
    await expect(page.getByTestId('feeder-wish')).toHaveAttribute('data-wish', 'snail-lettuce');
    await expect(page.getByTestId('feeder-gift-basket')).toHaveCount(0);
    await page.getByTestId('feeder-gift').click();
    await expect(page.getByTestId('feeder-confirm').getByRole('heading')).toHaveText(
      'Darovat salát za 2 žaludy?',
    );
    await page.getByTestId('feeder-yes').click();
    await expect(page.getByTestId('feeder-joy')).toHaveText('🐌 Šnek má radost! 💛');
    await expect(page.getByTestId('header-balance')).toHaveText('98 žaludů');
    // The wish never comes back by itself; the sticker is in the album.
    await page.reload();
    await expect(page.getByTestId('feeder-wish')).toHaveAttribute('data-wish', '');
    await page.goto('/1/me/album/nest-gifts');
    await expect(page.getByTestId('album-page-count')).toHaveText(/^2 z \d+$/);
    await expect(page.getByTestId('album-legend').getByRole('listitem')).toHaveCount(2);
    await expect(page.getByTestId('album-legend').getByRole('listitem')).toContainText([
      'Ještě ne',
      'Darováno, sbírka hotová',
    ]);
    await expect(
      page.locator('[data-testid="album-sticker"][data-id="wish:snail-lettuce"] [role="img"]'),
    ).toHaveAccessibleName('Šnek: Salát: máš');
    expect(beyondStart(api)).toEqual(['POST /api/shop']);
  });

  for (const [width, height] of [
    [360, 740],
    [844, 390],
    [1280, 800],
  ])
    test(
      `garden and feeder fit ${width} × ${height}: no sideways scroll, 48px controls`,
      { tag: '@touch' },
      async ({ page }) => {
        const full = bed([daisy, plant('lavender', 1, 0), plant('cherry', 2, 0)], 4, {
          weeds: 2,
          basket: { carrot: 3, cherry: 2 },
        });
        await open(page, purse(full));
        await page.setViewportSize({ width, height });
        await page.goto('/1/me/garden');
        await expect(page.getByTestId(`garden-bed-${BED}`)).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(
          0,
        );
        // The next column is a narrow fence beside the bed, not a card under it.
        const bedBox = (await page.getByTestId(`garden-bed-${BED}`).boundingBox())!;
        const fence = (await page.getByTestId(`garden-column-${BED}`).boundingBox())!;
        expect(fence.x).toBeGreaterThanOrEqual(bedBox.x + bedBox.width);
        expect(fence.y).toBeLessThan(bedBox.y + bedBox.height / 2);
        expect(fence.width).toBeLessThanOrEqual(100);
        expect(fence.x + fence.width).toBeLessThanOrEqual(width);
        // The can and its buttons are in view at the start.
        const water = (await page.getByTestId('garden-water').boundingBox())!;
        expect(water.y + water.height).toBeLessThanOrEqual(height);
        for (const control of await page
          .locator(
            '[data-testid^="garden-cell-"], [data-testid^="garden-plant-"], [data-testid="garden-water"], [data-testid^="garden-produce-"]',
          )
          .all()) {
          const box = (await control.boundingBox())!;
          expect(box.height).toBeGreaterThanOrEqual(48);
          expect(box.width).toBeGreaterThanOrEqual(48);
        }
        await page.goto('/1/me/feeder');
        await expect(page.getByTestId('feeder-foods')).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(
          0,
        );
        for (const control of await page
          .locator('[data-testid^="feeder-buy-"], [data-testid^="feeder-basket-"]')
          .all())
          expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(48);
        // "Můj pokrok" with its four tiles: no sideways scroll, the practice button in view.
        await page.goto('/1/me');
        await expect(page.getByTestId('me-garden')).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(
          0,
        );
        expect((await page.getByTestId('me-garden').boundingBox())!.height).toBeGreaterThanOrEqual(
          48,
        );
      },
    );
});
