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
 * Prices and unlocks are in src/lib/economy/numbers.ts (`ITEM_TERMS`), with
 * every other number of the economy.
 *
 * Rules (A18, owner): fixed prices shown up front and never changed, no sales,
 * no random boxes, never real money; bought items stay forever and are put on,
 * placed and taken off for free; unlocks come from learning (known words or
 * facts, games played), never from days in a row.
 */

import { ITEM_TERMS, type Unlock } from '../economy/numbers.js';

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
  | 'wall'
  | 'floor-left'
  | 'floor-right'
  | 'floor-corner'
  | 'rug';

export const WEAR_SLOTS: readonly WearSlot[] = ['head', 'eyes', 'neck', 'back', 'bubble'];
export const SCENE_SLOTS: readonly SceneSlot[] = [
  'home',
  'sky',
  'friend',
  'top',
  'hang-left',
  'hang-right',
  'wall',
  'floor-left',
  'floor-right',
  'floor-corner',
  'rug',
];

/** Progress the shop may ask for (from the store: known items and games of the account). */
export interface NestStats {
  knownWords: number;
  knownFacts: number;
  /** Games finished, all grades of the account (the wallet counts them). */
  games: number;
  /** Album stickers reached in the account's grade (A14). */
  stickers: number;
}

/**
 * When an item can be bought. Data (economy/numbers.ts), so a new rule is a
 * new kind there and a line in `unlocked` and `unlockText`.
 */
export type UnlockRule = Unlock;

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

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

const RAW: readonly DistributiveOmit<NestItem, 'price' | 'unlock'>[] = [
  // Na sovu
  {
    id: 'bow',
    category: 'wear',
    slot: 'neck',
    name: 'Mašle',
    accusative: 'mašli',
  },
  {
    id: 'beanie',
    category: 'wear',
    slot: 'head',
    name: 'Čepice',
    accusative: 'čepici',
  },
  {
    id: 'glasses',
    category: 'wear',
    slot: 'eyes',
    name: 'Brýle',
    accusative: 'brýle',
  },
  {
    id: 'scarf',
    category: 'wear',
    slot: 'neck',
    name: 'Šála',
    accusative: 'šálu',
  },
  {
    id: 'sunhat',
    category: 'wear',
    slot: 'head',
    name: 'Klobouk',
    accusative: 'klobouk',
  },
  {
    id: 'headphones',
    category: 'wear',
    slot: 'head',
    name: 'Sluchátka',
    accusative: 'sluchátka',
  },
  {
    id: 'backpack',
    category: 'wear',
    slot: 'back',
    name: 'Batoh',
    accusative: 'batoh',
  },
  {
    id: 'cape',
    category: 'wear',
    slot: 'back',
    name: 'Plášť',
    accusative: 'plášť',
  },
  {
    id: 'wizard-hat',
    category: 'wear',
    slot: 'head',
    name: 'Kouzelnický klobouk',
    accusative: 'kouzelnický klobouk',
  },
  {
    id: 'crown',
    category: 'wear',
    slot: 'head',
    name: 'Koruna',
    accusative: 'korunu',
  },

  // Kamarádi
  {
    id: 'ladybird',
    category: 'friends',
    slot: 'friend',
    name: 'Beruška',
    accusative: 'berušku',
  },
  {
    id: 'snail',
    category: 'friends',
    slot: 'friend',
    name: 'Šnek',
    accusative: 'šneka',
  },
  {
    id: 'mouse',
    category: 'friends',
    slot: 'friend',
    name: 'Myška',
    accusative: 'myšku',
  },
  {
    id: 'butterfly',
    category: 'friends',
    slot: 'friend',
    name: 'Motýl',
    accusative: 'motýla',
  },
  {
    id: 'hedgehog',
    category: 'friends',
    slot: 'friend',
    name: 'Ježek',
    accusative: 'ježka',
  },
  {
    id: 'owlet',
    category: 'friends',
    slot: 'friend',
    name: 'Sovička',
    accusative: 'sovičku',
  },

  // Výzdoba hnízda
  {
    id: 'flower-pot',
    category: 'decor',
    slot: 'floor-right',
    name: 'Kytka v květináči',
    accusative: 'kytku v květináči',
  },
  {
    id: 'rug',
    category: 'decor',
    slot: 'rug',
    name: 'Kobereček',
    accusative: 'kobereček',
  },
  {
    id: 'lantern',
    category: 'decor',
    slot: 'hang-left',
    name: 'Lucerna',
    accusative: 'lucernu',
  },
  {
    id: 'picture',
    category: 'decor',
    slot: 'wall',
    name: 'Obrázek',
    accusative: 'obrázek',
  },
  {
    id: 'garland',
    category: 'decor',
    slot: 'top',
    name: 'Girlanda',
    accusative: 'girlandu',
  },
  {
    id: 'mushroom-lamp',
    category: 'decor',
    slot: 'floor-corner',
    name: 'Houbová lampička',
    accusative: 'houbovou lampičku',
  },
  {
    id: 'swing',
    category: 'decor',
    slot: 'hang-right',
    name: 'Houpačka',
    accusative: 'houpačku',
  },
  {
    id: 'bookshelf',
    category: 'decor',
    slot: 'floor-left',
    name: 'Knihovnička',
    accusative: 'knihovničku',
  },
  {
    id: 'hammock',
    category: 'decor',
    slot: 'hang-right',
    name: 'Houpací síť',
    accusative: 'houpací síť',
  },

  // Domeček: bought in order, each one a bigger scene.
  {
    id: 'home-nest',
    category: 'home',
    slot: 'home',
    name: 'Hnízdo',
    accusative: 'hnízdo',
    starter: true,
  },
  {
    id: 'home-cosy',
    category: 'home',
    slot: 'home',
    name: 'Útulné hnízdo',
    accusative: 'útulné hnízdo',
    requires: 'home-nest',
  },
  {
    id: 'home-hollow',
    category: 'home',
    slot: 'home',
    name: 'Dutina ve stromě',
    accusative: 'dutinu ve stromě',
    requires: 'home-cosy',
  },
  {
    id: 'home-treehouse',
    category: 'home',
    slot: 'home',
    name: 'Domeček na stromě',
    accusative: 'domeček na stromě',
    requires: 'home-hollow',
  },

  // Obloha a kouzla: always on sale, never seasonal.
  {
    id: 'sky-stars',
    category: 'sky',
    slot: 'sky',
    name: 'Hvězdy',
    accusative: 'hvězdy',
  },
  {
    id: 'sky-leaves',
    category: 'sky',
    slot: 'sky',
    name: 'Padající listí',
    accusative: 'padající listí',
  },
  {
    id: 'sky-snow',
    category: 'sky',
    slot: 'sky',
    name: 'Sněhové vločky',
    accusative: 'sněhové vločky',
  },
  {
    id: 'sky-fireflies',
    category: 'sky',
    slot: 'sky',
    name: 'Světlušky',
    accusative: 'světlušky',
  },
  {
    id: 'sky-rainbow',
    category: 'sky',
    slot: 'sky',
    name: 'Duha',
    accusative: 'duhu',
  },
  {
    id: 'sky-aurora',
    category: 'sky',
    slot: 'sky',
    name: 'Polární záře',
    accusative: 'polární záři',
  },

  // Triky: the owl does them when tapped.
  {
    id: 'trick-wave',
    category: 'tricks',
    trick: 'wave',
    name: 'Mávání',
    accusative: 'mávání',
    starter: true,
  },
  {
    id: 'trick-wink',
    category: 'tricks',
    trick: 'wink',
    name: 'Mrknutí',
    accusative: 'mrknutí',
  },
  {
    id: 'trick-dance',
    category: 'tricks',
    trick: 'dance',
    name: 'Tanec',
    accusative: 'tanec',
  },
  {
    id: 'trick-hoot',
    category: 'tricks',
    trick: 'hoot',
    name: 'Hú hú',
    accusative: 'hú hú',
  },
  {
    id: 'trick-spin',
    category: 'tricks',
    trick: 'spin',
    name: 'Otočka',
    accusative: 'otočku',
  },

  // Bubliny: the owl's greeting.
  {
    id: 'bubble-ahoj',
    category: 'bubbles',
    slot: 'bubble',
    text: 'Ahoj!',
    name: 'Ahoj!',
    accusative: 'bublinu „Ahoj!“',
    starter: true,
  },
  {
    id: 'bubble-hello',
    category: 'bubbles',
    slot: 'bubble',
    text: 'Hello!',
    name: 'Hello!',
    accusative: 'bublinu „Hello!“',
  },
  {
    id: 'bubble-hoot',
    category: 'bubbles',
    slot: 'bubble',
    text: 'Hú hú!',
    name: 'Hú hú!',
    accusative: 'bublinu „Hú hú!“',
  },
  {
    id: 'bubble-go',
    category: 'bubbles',
    slot: 'bubble',
    text: 'Jdeme na to!',
    name: 'Jdeme na to!',
    accusative: 'bublinu „Jdeme na to!“',
  },

  // Jídlo: a game or less, eaten at once (never owned).
  {
    id: 'food-berries',
    category: 'food',
    meal: 'snack',
    name: 'Borůvky',
    accusative: 'borůvky',
  },
  {
    id: 'food-seeds',
    category: 'food',
    meal: 'snack',
    name: 'Semínka',
    accusative: 'semínka',
  },
  {
    id: 'food-apple',
    category: 'food',
    meal: 'snack',
    name: 'Jablíčko',
    accusative: 'jablíčko',
  },
  {
    id: 'food-cookie',
    category: 'food',
    meal: 'snack',
    name: 'Sušenka',
    accusative: 'sušenku',
  },
  {
    id: 'food-honey',
    category: 'food',
    meal: 'meal',
    name: 'Med',
    accusative: 'med',
  },
  {
    id: 'food-pancake',
    category: 'food',
    meal: 'meal',
    name: 'Palačinka',
    accusative: 'palačinku',
  },
  {
    id: 'food-soup',
    category: 'food',
    meal: 'meal',
    name: 'Polévka',
    accusative: 'polévku',
  },
  {
    id: 'food-pie',
    category: 'food',
    meal: 'feast',
    name: 'Žaludový koláč',
    accusative: 'žaludový koláč',
  },
];

/** Every item with its price and unlock from economy/numbers.ts (one table to tune). */
export const ITEMS: readonly NestItem[] = RAW.map((item) => {
  const terms = ITEM_TERMS[item.id];
  return {
    ...item,
    price: terms?.price ?? 0,
    unlock: terms?.unlock ?? { kind: 'none' },
  } as NestItem;
});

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
    case 'stickers':
      return stats.stickers >= rule.count;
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
    case 'stickers':
      return `Odemkne se, až budeš mít ${plural(rule.count, 'nálepku', 'nálepky', 'nálepek')} v albu`;
  }
}
