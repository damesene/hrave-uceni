/**
 * Every number of the acorn economy in one place (accounts plan, "F6
 * decisions"), so the owner can tune it here and nowhere else: what a game
 * earns, the daily cap, the challenges, and what each thing costs and what
 * unlocks it. Plain data, no imports: the browser, the API and the scripts
 * read the same values.
 *
 * Small numbers a child can count. A normal week (2 or 3 games a day) brings
 * about 30 to 40 acorns, a very active one 80 to 100 (the daily cap). Under
 * these numbers (`expectedWeeks` in numbers.test.ts checks the curve):
 * - the first thing (5) after 2 or 3 games; common things (5 to 15) every day
 *   or two; better ones (20 to 30) about a week; long goals (40 to 60) two;
 * - the homes 30, 60 and 100: about one, two and three weeks of normal play;
 * - the whole shop (about 900 acorns) half a school year of normal play,
 *   about ten weeks of a very active one, before recolouring, spells and
 *   food, which keep acorns useful once everything is owned;
 * - about half of the things wait for learning (words or facts known,
 *   album stickers, games played), never for days in a row.
 */

/** What a finished game brings. */
export const EARN = {
  /** Any finished game or practice round. */
  finished: 1,
  /** A good game (`GOOD_STARS` or more), or a practice round where something got better. */
  good: 1,
  /** Each item that reached "umím" after "nejde mi" (Odvážlivec, A14). */
  brave: 3,
  /** A finished daily challenge (not counted in the cap). */
  challenge: 2,
} as const;

/** Stars of a good game. */
export const GOOD_STARS = 2;

/** At most this many acorns from games in the child's local day; the game still plays past it. */
export const DAILY_GAME_CAP = 15;

/** Challenges offered each day, and paid at most (A17). */
export const CHALLENGES_PER_DAY = 3;

/** What each kind of challenge asks (challenges.ts). */
export const CHALLENGE_TARGETS = {
  /** "Dohraj 3 hry". */
  games: 3,
  /** "Odpověz správně na 15 otázek". */
  right: 15,
  /** "Zahraj si 2 různé hry". */
  variety: 2,
} as const;

/**
 * A game earns only within this many days of its local day when it reaches
 * the API (a queue kept offline for longer brings its games, not acorns), so
 * the counters per day the wallet keeps (`DAYS_KEPT`) always cover it.
 */
export const EARN_WINDOW_DAYS = 7;
/** Days of counters the wallet keeps (the cap, challenges paid). */
export const DAYS_KEPT = 10;

/**
 * The parent's acorns (A19, "Pro rodiče"): at most this many added or taken
 * in one change, and a note of at most `PARENT_NOTE_MAX` characters.
 */
export const PARENT_ACORNS_MAX = 200;
export const PARENT_NOTE_MAX = 60;

/** Recolouring one thing, each change (back and forth alike). */
export const RECOLOR_PRICE = 1;
/** A spell for the day, until the child's local midnight. */
export const SPELL_PRICE = 2;

/**
 * A spell opens after this many games finished on the child's local day
 * (owner: a reward for playing, not a shortcut; rounds count once, like the cap).
 */
export const SPELL_GAMES_TODAY = 2;

/** What unlocks a thing (catalogue.ts `UnlockRule`). */
export type Unlock =
  | { kind: 'none' }
  | { kind: 'known-words'; count: number }
  | { kind: 'known-facts'; count: number }
  | { kind: 'games'; count: number }
  | { kind: 'stickers'; count: number };

const none: Unlock = { kind: 'none' };
const words = (count: number): Unlock => ({ kind: 'known-words', count });
const facts = (count: number): Unlock => ({ kind: 'known-facts', count });
const games = (count: number): Unlock => ({ kind: 'games', count });
const stickers = (count: number): Unlock => ({ kind: 'stickers', count });

/**
 * The price and unlock of every shop item, by id (catalogue.ts has the rest
 * of each item). Food 1 to 2, common 5 to 15, better 20 to 30, long goals 40
 * to 60, homes 30 / 60 / 100 (owner). Starters cost 0.
 */
export const ITEM_TERMS: Readonly<Record<string, { price: number; unlock: Unlock }>> = {
  // Na sovu
  bow: { price: 5, unlock: none },
  beanie: { price: 8, unlock: none },
  glasses: { price: 10, unlock: none },
  scarf: { price: 12, unlock: words(5) },
  sunhat: { price: 15, unlock: none },
  headphones: { price: 20, unlock: words(10) },
  backpack: { price: 22, unlock: none },
  cape: { price: 28, unlock: stickers(15) },
  'wizard-hat': { price: 45, unlock: words(30) },
  crown: { price: 55, unlock: stickers(40) },
  // Výzdoba
  'flower-pot': { price: 5, unlock: none },
  rug: { price: 8, unlock: none },
  lantern: { price: 10, unlock: games(5) },
  picture: { price: 12, unlock: none },
  garland: { price: 15, unlock: stickers(5) },
  'mushroom-lamp': { price: 20, unlock: facts(15) },
  swing: { price: 25, unlock: none },
  bookshelf: { price: 30, unlock: words(20) },
  hammock: { price: 40, unlock: games(20) },
  // Domeček: bought in order
  'home-nest': { price: 0, unlock: none },
  'home-cosy': { price: 30, unlock: none },
  'home-hollow': { price: 60, unlock: stickers(10) },
  'home-treehouse': { price: 100, unlock: stickers(30) },
  // Obloha a kouzla
  'sky-stars': { price: 8, unlock: none },
  'sky-leaves': { price: 10, unlock: none },
  'sky-snow': { price: 12, unlock: facts(5) },
  'sky-fireflies': { price: 20, unlock: none },
  'sky-aurora': { price: 45, unlock: facts(40) },
  // Triky
  'trick-wave': { price: 0, unlock: none },
  'trick-wink': { price: 6, unlock: none },
  'trick-dance': { price: 12, unlock: games(10) },
  'trick-hoot': { price: 15, unlock: none },
  'trick-spin': { price: 22, unlock: facts(25) },
  // Bubliny
  'bubble-ahoj': { price: 0, unlock: none },
  'bubble-hello': { price: 5, unlock: words(3) },
  'bubble-hoot': { price: 8, unlock: none },
  'bubble-go': { price: 12, unlock: games(8) },
  // Jídlo
  'food-berries': { price: 1, unlock: none },
  'food-seeds': { price: 1, unlock: none },
  'food-apple': { price: 1, unlock: none },
  'food-cookie': { price: 1, unlock: none },
  'food-honey': { price: 2, unlock: none },
  'food-pancake': { price: 2, unlock: none },
  'food-soup': { price: 2, unlock: none },
  'food-pie': { price: 2, unlock: none },
};

/**
 * The garden (F6b, "Garden v2"), the feeder and the friends' wishes. Seeds
 * by kind (owner: flower 2, bush 5, tree 10); areas and bed columns open by
 * the album of their grade, then cost acorns; feeder food 1 or 2 (owner);
 * gifts 2 or 3. Counted in games, never in time.
 */
export const SEED_PRICE = { flower: 2, bush: 5, tree: 10 } as const;

/**
 * What opens a garden area or a column: the album of the area's grade (a
 * column of the first area: of the grade played, garden/unlocks.ts).
 */
export type AlbumUnlock =
  | { kind: 'none' }
  | { kind: 'album-stickers'; count: number }
  | { kind: 'album-pages'; count: number };

const albumStickers = (count: number): AlbumUnlock => ({ kind: 'album-stickers', count });
const albumPages = (count: number): AlbumUnlock => ({ kind: 'album-pages', count });

/**
 * A further garden area (owner): the first (Záhonek) opens free with the
 * first game in any grade; another opens once a page of its grade's album is
 * complete, then costs 20.
 */
export const AREA_TERMS: { price: number; unlock: AlbumUnlock } = {
  price: 20,
  unlock: albumPages(1),
};

/**
 * Each bed column by its number (owner): the 1st is open with the area, the
 * 2nd with the first sticker "umím" in its grade's album, the 3rd to 6th
 * with 1 to 4 complete pages of it (the first area's: the album of the grade
 * it is widened in, `columnAlbumGrade`).
 */
export const COLUMN_TERMS: Readonly<Record<number, { price: number; unlock: AlbumUnlock }>> = {
  2: { price: 5, unlock: albumStickers(1) },
  3: { price: 10, unlock: albumPages(1) },
  4: { price: 15, unlock: albumPages(2) },
  5: { price: 20, unlock: albumPages(3) },
  6: { price: 25, unlock: albumPages(4) },
};

/**
 * Each food's price and unlock at its feeding place, by food id
 * (`src/lib/nest/animals.ts` has the rest).
 */
export const FEEDER_TERMS: Readonly<Record<string, { price: number; unlock: Unlock }>> = {
  acorns: { price: 1, unlock: none },
  seeds: { price: 1, unlock: none },
  suet: { price: 2, unlock: games(5) },
  apple: { price: 2, unlock: none },
  berries: { price: 2, unlock: none },
  carrot: { price: 2, unlock: facts(20) },
  hay: { price: 2, unlock: words(20) },
  honey: { price: 2, unlock: words(40) },
};

/**
 * The things that stand in the owl's world, opened for acorns ("Postavit",
 * owner 2026-12-14), by thing id (`src/lib/world/things.ts` has the rest).
 * The bird feeder stands free from the start, so the first animals come at
 * once; the nut bowl soon after (a common thing), the bowl by the fence and
 * the krmelec once games are played, the beehive once Louka is open (a
 * better thing: it pollinates Louka and gives honey).
 */
export const THING_TERMS: Readonly<Record<string, { price: number; unlock: Unlock }>> = {
  'nut-bowl': { price: 6, unlock: none },
  bowl: { price: 10, unlock: games(5) },
  krmelec: { price: 15, unlock: games(10) },
  beehive: { price: 20, unlock: none },
};

/** Each wish's gift price, by wish id (wishes.ts has the rest). */
export const GIFT_PRICES: Readonly<Record<string, number>> = {
  'tit-house': 3,
  'hedgehog-leaves': 2,
  'badger-honey': 2,
  'snail-lettuce': 2,
  'butterfly-flower': 2,
  'ladybird-flower': 2,
  'mouse-cheese': 2,
  'owlet-book': 3,
  // Wishes for produce: free from the basket, or bought for these.
  'sparrow-seeds': 2,
  'tit-seeds': 2,
  'jay-berries': 2,
  'squirrel-nut': 2,
  'deer-apple': 2,
  'hare-carrot': 2,
  'hedgehog-apple': 2,
  'snail-carrot': 2,
  'butterfly-berries': 2,
  'mouse-seeds': 2,
  'mouse-nut': 2,
};

export const GARDEN = {
  /**
   * Drops a plant needs to be grown (a game's sunshine counts as one): a
   * flower 2, a bush 4, a tree 8 (the owner's 1, 2 and 4 cans of the first
   * garden, at a drop per half step).
   */
  dropsToGrow: { flower: 2, bush: 4, tree: 8 },
  /** Water a can holds: a right answer in a watering round one drop, poured by the child. */
  canSize: 5,
  /** The bed of an area: 2 rows, 1 column at the start, at most 6 (owner). */
  rows: 2,
  startColumns: 1,
  maxColumns: 6,
  /** A weed about every 4th game, at most 3 at once (owner). */
  weedEvery: 4,
  maxWeeds: 3,
  /** Produce about every 5th game on a grown plant that bears it, at most 3 waiting (owner). */
  fruitEvery: 5,
  /** With the beehive built, its area's plants bear every 3rd game instead (the bees pollinate). */
  pollinatedFruitEvery: 3,
  /** The beehive puts a honey in the basket every 4th game (up to `basketMax`). */
  honeyEvery: 4,
  maxFruit: 3,
  /** At most this many of a kind in the basket; it never spoils (owner). */
  basketMax: 10,
} as const;

/**
 * Visits that make an animal a friend (owner: friends are tamed, never
 * bought). A feeding animal comes once per food, a garden animal at most
 * once a local day.
 */
export const TAME_VISITS = 3;

/** A new wish: at least this many games and local days since the last one (owner). */
export const WISH_AFTER = { games: 5, days: 2 } as const;
