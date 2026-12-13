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

/** Recolouring one thing, each change (back and forth alike). */
export const RECOLOR_PRICE = 1;
/** A spell for the day, until the child's local midnight. */
export const SPELL_PRICE = 2;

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
  // Kamarádi
  ladybird: { price: 6, unlock: none },
  snail: { price: 10, unlock: none },
  mouse: { price: 15, unlock: facts(10) },
  butterfly: { price: 20, unlock: none },
  hedgehog: { price: 28, unlock: stickers(20) },
  owlet: { price: 50, unlock: games(30) },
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
  'sky-rainbow': { price: 25, unlock: games(15) },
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
 * The garden, the feeder and the friends' wishes (F6b). Seeds by kind
 * (owner: flower 2, bush 5, tree 10), rarer seeds and guests unlock by
 * learning; feeder food 1 or 2 (owner); gifts 2 or 3. Counted in games,
 * never in time.
 */
export const SEED_PRICE = { flower: 2, bush: 5, tree: 10 } as const;

/** Seeds that wait for learning, by seed id (any other: `none`). */
export const SEED_UNLOCKS: Readonly<Record<string, Unlock>> = {
  sunflower: words(10),
  blueberry: facts(20),
  cherry: words(30),
};

/** Each feeder food's price and unlock, by food id (feeder.ts has the rest). */
export const FEEDER_TERMS: Readonly<Record<string, { price: number; unlock: Unlock }>> = {
  acorns: { price: 1, unlock: none },
  seeds: { price: 1, unlock: none },
  apple: { price: 2, unlock: none },
  berries: { price: 2, unlock: none },
  carrot: { price: 2, unlock: facts(20) },
  hay: { price: 2, unlock: words(20) },
  honey: { price: 2, unlock: words(40) },
};

/** Each wish's gift price, by wish id (wishes.ts has the rest). */
export const GIFT_PRICES: Readonly<Record<string, number>> = {
  'ladybird-flower': 2,
  'snail-lettuce': 2,
  'mouse-cheese': 2,
  'squirrel-scarf': 3,
  'hedgehog-leaves': 2,
  'butterfly-honey': 2,
  'sparrow-house': 3,
  'owlet-book': 3,
};

export const GARDEN = {
  /** Full cans a plant needs to be grown: a flower blooms after 1, a bush 2, a tree 4 (owner). */
  wateringsToGrow: { flower: 1, bush: 2, tree: 4 },
  /** Water a can holds: one practice question one drop; a full can grows every plant a step. */
  canSize: 5,
  /** Plots at the start, more for album stickers reached, at most this many per grade. */
  startPlots: 6,
  plotsPerStep: 6,
  /** Album stickers reached (about an album page) for each step of more plots. */
  stickersPerStep: 10,
  maxPlots: 24,
  /** A weed about every 4th game, at most 3 at once (owner). */
  weedEvery: 4,
  maxWeeds: 3,
  /** Fruit about every 5th game on a grown fruit plant, at most 3 waiting (owner). */
  fruitEvery: 5,
  maxFruit: 3,
} as const;

/** A new wish: at least this many games and local days since the last one (owner). */
export const WISH_AFTER = { games: 5, days: 2 } as const;
