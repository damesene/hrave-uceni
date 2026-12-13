/**
 * The owl nest's shop (accounts plan, A18): every item as data. Pure, no
 * Svelte, so Functions can run the same rules in F6. The drawings live in
 * src/lib/owl/props/ (worn by the owl) and src/lib/nest/art/ (the nest scene),
 * keyed by item id in src/lib/nest/art.ts; catalogue.test.ts and art.test.ts
 * fail on an item without one.
 *
 * A new item is one entry in ITEMS plus its drawing (and its trick or bubble
 * text where the category needs one).
 *
 * Rules (A18, owner): fixed prices shown up front and never changed, no sales,
 * no random boxes, never real money; bought items stay forever and are put on,
 * placed and taken off for free; unlocks come from learning (known words or
 * facts, games played), never from days in a row.
 */

/** The shop's tabs, in order. */
export type CategoryId =
  'wear' | 'friends' | 'decor' | 'home' | 'sky' | 'tricks' | 'bubbles' | 'food';

export interface Category {
  id: CategoryId;
  name: string;
  /** The tab's big icon. */
  emoji: string;
}

export const CATEGORIES: readonly Category[] = [
  { id: 'wear', name: 'Na sovu', emoji: '🎩' },
  { id: 'friends', name: 'Kamarádi', emoji: '🐭' },
  { id: 'decor', name: 'Výzdoba', emoji: '🏮' },
  { id: 'home', name: 'Domeček', emoji: '🏡' },
  { id: 'sky', name: 'Obloha a kouzla', emoji: '🌈' },
  { id: 'tricks', name: 'Triky', emoji: '🎭' },
  { id: 'bubbles', name: 'Bubliny', emoji: '💬' },
  { id: 'food', name: 'Jídlo', emoji: '🍓' },
];

/** Where the owl wears a thing (anchors in src/lib/owl/owl.ts, SLOTS). */
export type WearSlot = 'head' | 'eyes' | 'neck' | 'back' | 'bubble';
/** Where a thing sits in the nest scene (anchors in src/lib/nest/art.ts, SCENE_SPOTS). */
export type SceneSlot =
  | 'home'
  | 'sky'
  | 'friend'
  | 'top'
  | 'hang-left'
  | 'hang-right'
  | 'wall-left'
  | 'wall-right'
  | 'floor'
  | 'floor-left'
  | 'floor-right';

export const WEAR_SLOTS: readonly WearSlot[] = ['head', 'eyes', 'neck', 'back', 'bubble'];
export const SCENE_SLOTS: readonly SceneSlot[] = [
  'home',
  'sky',
  'friend',
  'top',
  'hang-left',
  'hang-right',
  'wall-left',
  'wall-right',
  'floor',
  'floor-left',
  'floor-right',
];

/** Progress the shop may ask for (from the store: known items and games of the account). */
export interface NestStats {
  knownWords: number;
  knownFacts: number;
  games: number;
}

/** When an item can be bought. Data, so a new rule is a new kind here and a line in `unlocked`. */
export type UnlockRule =
  | { kind: 'none' }
  | { kind: 'known-words'; count: number }
  | { kind: 'known-facts'; count: number }
  | { kind: 'games'; count: number };

/** Owl tricks (OwlAnimation names drawn by OwlGuide as `.anim-<name>`). */
export type TrickName = 'wave' | 'wink' | 'dance' | 'hoot' | 'spin';

interface ItemBase {
  id: string;
  /** Its name in the shop ("Čepice"). */
  name: string;
  /** The name after "Koupit" ("Koupit čepici za 30 🌰?"). */
  accusative: string;
  /** Fixed, never changed (A18). 0 only for a starter. */
  price: number;
  unlock: UnlockRule;
  /** Owned from the start (and put on): the plain nest, the first trick and greeting. */
  starter?: boolean;
  /** Bought only after this one (the homes, in order). */
  requires?: string;
}

export type NestItem =
  | (ItemBase & { category: 'wear'; slot: Exclude<WearSlot, 'bubble'> })
  | (ItemBase & { category: 'bubbles'; slot: 'bubble'; text: string })
  | (ItemBase & { category: 'friends'; slot: 'friend' })
  | (ItemBase & { category: 'decor'; slot: Exclude<SceneSlot, 'home' | 'sky' | 'friend'> })
  | (ItemBase & { category: 'home'; slot: 'home' })
  | (ItemBase & { category: 'sky'; slot: 'sky' })
  | (ItemBase & { category: 'tricks'; trick: TrickName })
  | (ItemBase & { category: 'food'; meal: MealSize });

/**
 * How long a meal keeps the owl "najedená" (food.ts). Food is never owned:
 * buying it feeds the owl at once.
 */
export type MealSize = 'snack' | 'meal' | 'feast';

/**
 * The price curve, in games: a typical game brings about 15 acorns (A16: ten
 * answers, about six right on items "učím se" or "nejde mi" at 2 each, 3 for
 * finishing the game). Under these numbers:
 * - the cheapest items (15 to 25) come after one or two games, so there is
 *   always something within reach;
 * - most items (30 to 60) come every 2 to 4 games;
 * - a few long goals: the crown, the wizard hat and the northern lights (80 to
 *   100, 6 or 7 games) and the homes (150, 300, 600: about 10, 20 and 40
 *   games, bought in order, the treehouse several weeks of normal play);
 * - food (5 to 15) is a game or less, so acorns keep a gentle use when the
 *   child owns everything.
 */
export const ACORNS_PER_GAME = 15;

const none: UnlockRule = { kind: 'none' };

export const ITEMS: readonly NestItem[] = [
  // Na sovu
  {
    id: 'bow',
    category: 'wear',
    slot: 'neck',
    name: 'Mašle',
    accusative: 'mašli',
    price: 15,
    unlock: none,
  },
  {
    id: 'beanie',
    category: 'wear',
    slot: 'head',
    name: 'Čepice',
    accusative: 'čepici',
    price: 30,
    unlock: none,
  },
  {
    id: 'glasses',
    category: 'wear',
    slot: 'eyes',
    name: 'Brýle',
    accusative: 'brýle',
    price: 35,
    unlock: none,
  },
  {
    id: 'scarf',
    category: 'wear',
    slot: 'neck',
    name: 'Šála',
    accusative: 'šálu',
    price: 40,
    unlock: none,
  },
  {
    id: 'sunhat',
    category: 'wear',
    slot: 'head',
    name: 'Klobouk',
    accusative: 'klobouk',
    price: 45,
    unlock: none,
  },
  {
    id: 'headphones',
    category: 'wear',
    slot: 'head',
    name: 'Sluchátka',
    accusative: 'sluchátka',
    price: 50,
    unlock: none,
  },
  {
    id: 'backpack',
    category: 'wear',
    slot: 'back',
    name: 'Batoh',
    accusative: 'batoh',
    price: 55,
    unlock: none,
  },
  {
    id: 'cape',
    category: 'wear',
    slot: 'back',
    name: 'Plášť',
    accusative: 'plášť',
    price: 60,
    unlock: none,
  },
  {
    id: 'wizard-hat',
    category: 'wear',
    slot: 'head',
    name: 'Kouzelnický klobouk',
    accusative: 'kouzelnický klobouk',
    price: 80,
    unlock: { kind: 'known-words', count: 20 },
  },
  {
    id: 'crown',
    category: 'wear',
    slot: 'head',
    name: 'Koruna',
    accusative: 'korunu',
    price: 100,
    unlock: { kind: 'games', count: 15 },
  },

  // Kamarádi
  {
    id: 'ladybird',
    category: 'friends',
    slot: 'friend',
    name: 'Beruška',
    accusative: 'berušku',
    price: 20,
    unlock: none,
  },
  {
    id: 'snail',
    category: 'friends',
    slot: 'friend',
    name: 'Šnek',
    accusative: 'šneka',
    price: 30,
    unlock: none,
  },
  {
    id: 'mouse',
    category: 'friends',
    slot: 'friend',
    name: 'Myška',
    accusative: 'myšku',
    price: 40,
    unlock: none,
  },
  {
    id: 'butterfly',
    category: 'friends',
    slot: 'friend',
    name: 'Motýl',
    accusative: 'motýla',
    price: 45,
    unlock: none,
  },
  {
    id: 'hedgehog',
    category: 'friends',
    slot: 'friend',
    name: 'Ježek',
    accusative: 'ježka',
    price: 55,
    unlock: none,
  },
  {
    id: 'owlet',
    category: 'friends',
    slot: 'friend',
    name: 'Sovička',
    accusative: 'sovičku',
    price: 70,
    unlock: { kind: 'games', count: 10 },
  },

  // Výzdoba hnízda
  {
    id: 'flower-pot',
    category: 'decor',
    slot: 'floor-right',
    name: 'Kytka v květináči',
    accusative: 'kytku v květináči',
    price: 20,
    unlock: none,
  },
  {
    id: 'rug',
    category: 'decor',
    slot: 'floor',
    name: 'Kobereček',
    accusative: 'kobereček',
    price: 30,
    unlock: none,
  },
  {
    id: 'lantern',
    category: 'decor',
    slot: 'hang-left',
    name: 'Lucerna',
    accusative: 'lucernu',
    price: 35,
    unlock: none,
  },
  {
    id: 'picture',
    category: 'decor',
    slot: 'wall-right',
    name: 'Obrázek',
    accusative: 'obrázek',
    price: 40,
    unlock: none,
  },
  {
    id: 'garland',
    category: 'decor',
    slot: 'top',
    name: 'Girlanda',
    accusative: 'girlandu',
    price: 45,
    unlock: none,
  },
  {
    id: 'mushroom-lamp',
    category: 'decor',
    slot: 'floor-left',
    name: 'Houbová lampička',
    accusative: 'houbovou lampičku',
    price: 50,
    unlock: none,
  },
  {
    id: 'swing',
    category: 'decor',
    slot: 'hang-right',
    name: 'Houpačka',
    accusative: 'houpačku',
    price: 55,
    unlock: none,
  },
  {
    id: 'bookshelf',
    category: 'decor',
    slot: 'wall-left',
    name: 'Knihovnička',
    accusative: 'knihovničku',
    price: 60,
    unlock: none,
  },
  {
    id: 'hammock',
    category: 'decor',
    slot: 'hang-right',
    name: 'Houpací síť',
    accusative: 'houpací síť',
    price: 65,
    unlock: { kind: 'games', count: 5 },
  },

  // Domeček: bought in order, each one a bigger scene.
  {
    id: 'home-nest',
    category: 'home',
    slot: 'home',
    name: 'Hnízdo',
    accusative: 'hnízdo',
    price: 0,
    unlock: none,
    starter: true,
  },
  {
    id: 'home-cosy',
    category: 'home',
    slot: 'home',
    name: 'Útulné hnízdo',
    accusative: 'útulné hnízdo',
    price: 150,
    unlock: none,
    requires: 'home-nest',
  },
  {
    id: 'home-hollow',
    category: 'home',
    slot: 'home',
    name: 'Dutina ve stromě',
    accusative: 'dutinu ve stromě',
    price: 300,
    unlock: none,
    requires: 'home-cosy',
  },
  {
    id: 'home-treehouse',
    category: 'home',
    slot: 'home',
    name: 'Domeček na stromě',
    accusative: 'domeček na stromě',
    price: 600,
    unlock: none,
    requires: 'home-hollow',
  },

  // Obloha a kouzla: always on sale, never seasonal.
  {
    id: 'sky-stars',
    category: 'sky',
    slot: 'sky',
    name: 'Hvězdy',
    accusative: 'hvězdy',
    price: 25,
    unlock: none,
  },
  {
    id: 'sky-leaves',
    category: 'sky',
    slot: 'sky',
    name: 'Padající listí',
    accusative: 'padající listí',
    price: 35,
    unlock: none,
  },
  {
    id: 'sky-snow',
    category: 'sky',
    slot: 'sky',
    name: 'Sněhové vločky',
    accusative: 'sněhové vločky',
    price: 40,
    unlock: none,
  },
  {
    id: 'sky-fireflies',
    category: 'sky',
    slot: 'sky',
    name: 'Světlušky',
    accusative: 'světlušky',
    price: 45,
    unlock: none,
  },
  {
    id: 'sky-rainbow',
    category: 'sky',
    slot: 'sky',
    name: 'Duha',
    accusative: 'duhu',
    price: 50,
    unlock: none,
  },
  {
    id: 'sky-aurora',
    category: 'sky',
    slot: 'sky',
    name: 'Polární záře',
    accusative: 'polární záři',
    price: 90,
    unlock: { kind: 'known-facts', count: 20 },
  },

  // Triky: the owl does them when tapped.
  {
    id: 'trick-wave',
    category: 'tricks',
    trick: 'wave',
    name: 'Mávání',
    accusative: 'mávání',
    price: 0,
    unlock: none,
    starter: true,
  },
  {
    id: 'trick-wink',
    category: 'tricks',
    trick: 'wink',
    name: 'Mrknutí',
    accusative: 'mrknutí',
    price: 20,
    unlock: none,
  },
  {
    id: 'trick-dance',
    category: 'tricks',
    trick: 'dance',
    name: 'Tanec',
    accusative: 'tanec',
    price: 35,
    unlock: none,
  },
  {
    id: 'trick-hoot',
    category: 'tricks',
    trick: 'hoot',
    name: 'Hú hú',
    accusative: 'hú hú',
    price: 40,
    unlock: none,
  },
  {
    id: 'trick-spin',
    category: 'tricks',
    trick: 'spin',
    name: 'Otočka',
    accusative: 'otočku',
    price: 50,
    unlock: none,
  },

  // Bubliny: the owl's greeting.
  {
    id: 'bubble-ahoj',
    category: 'bubbles',
    slot: 'bubble',
    text: 'Ahoj!',
    name: 'Ahoj!',
    accusative: 'bublinu „Ahoj!“',
    price: 0,
    unlock: none,
    starter: true,
  },
  {
    id: 'bubble-hello',
    category: 'bubbles',
    slot: 'bubble',
    text: 'Hello!',
    name: 'Hello!',
    accusative: 'bublinu „Hello!“',
    price: 15,
    unlock: none,
  },
  {
    id: 'bubble-hoot',
    category: 'bubbles',
    slot: 'bubble',
    text: 'Hú hú!',
    name: 'Hú hú!',
    accusative: 'bublinu „Hú hú!“',
    price: 25,
    unlock: none,
  },
  {
    id: 'bubble-go',
    category: 'bubbles',
    slot: 'bubble',
    text: 'Jdeme na to!',
    name: 'Jdeme na to!',
    accusative: 'bublinu „Jdeme na to!“',
    price: 30,
    unlock: none,
  },

  // Jídlo: a game or less, eaten at once (never owned).
  {
    id: 'food-berries',
    category: 'food',
    meal: 'snack',
    name: 'Borůvky',
    accusative: 'borůvky',
    price: 5,
    unlock: none,
  },
  {
    id: 'food-seeds',
    category: 'food',
    meal: 'snack',
    name: 'Semínka',
    accusative: 'semínka',
    price: 5,
    unlock: none,
  },
  {
    id: 'food-apple',
    category: 'food',
    meal: 'snack',
    name: 'Jablíčko',
    accusative: 'jablíčko',
    price: 8,
    unlock: none,
  },
  {
    id: 'food-cookie',
    category: 'food',
    meal: 'snack',
    name: 'Sušenka',
    accusative: 'sušenku',
    price: 8,
    unlock: none,
  },
  {
    id: 'food-honey',
    category: 'food',
    meal: 'meal',
    name: 'Med',
    accusative: 'med',
    price: 10,
    unlock: none,
  },
  {
    id: 'food-pancake',
    category: 'food',
    meal: 'meal',
    name: 'Palačinka',
    accusative: 'palačinku',
    price: 12,
    unlock: none,
  },
  {
    id: 'food-soup',
    category: 'food',
    meal: 'meal',
    name: 'Polévka',
    accusative: 'polévku',
    price: 12,
    unlock: none,
  },
  {
    id: 'food-pie',
    category: 'food',
    meal: 'feast',
    name: 'Žaludový koláč',
    accusative: 'žaludový koláč',
    price: 15,
    unlock: none,
  },
];

const BY_ID = new Map(ITEMS.map((item) => [item.id, item]));

export const getItem = (id: string): NestItem | undefined => BY_ID.get(id);

export const itemsIn = (category: CategoryId): NestItem[] =>
  ITEMS.filter((item) => item.category === category);

/** Owned by everyone from the start. */
export const STARTERS: readonly NestItem[] = ITEMS.filter((item) => item.starter);

/** Whether the item is worn by the owl (its drawing an owl prop), placed in the scene, or a trick. */
export function itemPlace(item: NestItem): 'owl' | 'scene' | 'trick' | 'food' {
  if (item.category === 'tricks') return 'trick';
  if (item.category === 'food') return 'food';
  return item.category === 'wear' || item.category === 'bubbles' ? 'owl' : 'scene';
}

export function unlocked(rule: UnlockRule, stats: NestStats): boolean {
  switch (rule.kind) {
    case 'none':
      return true;
    case 'known-words':
      return stats.knownWords >= rule.count;
    case 'known-facts':
      return stats.knownFacts >= rule.count;
    case 'games':
      return stats.games >= rule.count;
  }
}

/** Czech plural: 1, 2 to 4, 5 and more. */
const plural = (n: number, one: string, few: string, many: string) =>
  `${n} ${n === 1 ? one : n >= 2 && n <= 4 ? few : many}`;

/** What a locked item waits for, in the child's words ("Odemkne se, až budeš umět 20 slovíček"). */
export function unlockText(rule: UnlockRule): string {
  switch (rule.kind) {
    case 'none':
      return '';
    case 'known-words':
      return `Odemkne se, až budeš umět ${plural(rule.count, 'slovíčko', 'slovíčka', 'slovíček')}`;
    case 'known-facts':
      return `Odemkne se, až budeš umět ${plural(rule.count, 'příklad', 'příklady', 'příkladů')}`;
    case 'games':
      return `Odemkne se, až dohraješ ${plural(rule.count, 'hru', 'hry', 'her')}`;
  }
}
