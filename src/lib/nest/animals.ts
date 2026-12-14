/**
 * The animals of the owl's world (owner, "the owl's world"): they come by
 * themselves, never bought, and an animal that came `TAME_VISITS` times
 * becomes a friend. Two ways to come, both with a finished game (by games,
 * never by time, never by chance):
 *
 * - **Feeding places** (`FEEDING_PLACES`): the child pours food at a place
 *   from the basket (`kinds/basket-food.ts`; owner, 2026-12-14: food is
 *   only grown, never bought); each food is produce of the garden (or the
 *   beehive's honey), belongs to one place and brings one animal with the
 *   next game. The bird
 *   feeder on the tree's branch is for birds only, the krmelec at the forest
 *   edge for the deer and the hare, the bowl by the fence for the hedgehog
 *   and the badger, the nut bowl at the tree's foot for the squirrel. Only
 *   the bird feeder stands from the start; the others are built for acorns
 *   first (`src/lib/world/things.ts`).
 * - **The garden** (`GARDEN_SIGNS`): the butterfly comes to any grown
 *   one-cell plant, the snail to a bed with something growing, the ladybird to a
 *   grown bush, the mouse to a basket with something in it, the owlet to a
 *   grown tree. One of them comes with each game (the first in order whose
 *   sign holds and who has not come that local day).
 *
 * Friends stay around their place and can wish (`wishes.ts`); the album's
 * page "Kamarádi" shows every animal (not yet, visited N of 3, friend).
 * One state per child, in the wallet (`src/lib/economy/yard.ts`). Pure;
 * relative imports only (the API runs it).
 */
import { TAME_VISITS } from '../economy/numbers.js';
import { stage, type GardenState } from '../garden/garden.js';
import { getSeed, type ProduceId } from '../garden/seeds.js';

export const ANIMAL_IDS = [
  'sparrow',
  'tit',
  'jay',
  'squirrel',
  'deer',
  'hare',
  'hedgehog',
  'badger',
  'snail',
  'butterfly',
  'ladybird',
  'mouse',
  'owlet',
] as const;
export type AnimalId = (typeof ANIMAL_IDS)[number];

export type FeedingPlaceId = 'bird-feeder' | 'nut-bowl' | 'krmelec' | 'bowl';

/**
 * What brings a garden animal: something in the garden, checked after each
 * game (`flower-grown`: any grown one-cell plant).
 */
export type GardenSign = 'plant' | 'flower-grown' | 'bush-grown' | 'basket' | 'tree-grown';

export interface Animal {
  id: AnimalId;
  /** "Veverka". */
  name: string;
  /** "veverku" ("Ochočit veverku"). */
  accusative: string;
  /** For screen readers only: the picture is always the drawing (`ANIMAL_ART`). */
  emoji: string;
  /** "Přiběhla veverka!" (the verb agrees with the animal). */
  arrived: string;
  /** "Veverka je tvoje kamarádka!" */
  tamed: string;
  /** How it comes. */
  comes: { by: 'food'; place: FeedingPlaceId } | { by: 'garden'; sign: GardenSign };
}

const animal = (a: Animal): Animal => a;

export const ANIMALS: Readonly<Record<AnimalId, Animal>> = {
  sparrow: animal({
    id: 'sparrow',
    name: 'Vrabec',
    accusative: 'vrabce',
    emoji: '🐦',
    arrived: 'Přiletěl vrabec!',
    tamed: 'Vrabec je tvůj kamarád!',
    comes: { by: 'food', place: 'bird-feeder' },
  }),
  tit: animal({
    id: 'tit',
    name: 'Sýkorka',
    accusative: 'sýkorku',
    emoji: '🐦',
    arrived: 'Přiletěla sýkorka!',
    tamed: 'Sýkorka je tvoje kamarádka!',
    comes: { by: 'food', place: 'bird-feeder' },
  }),
  jay: animal({
    id: 'jay',
    name: 'Sojka',
    accusative: 'sojku',
    emoji: '🐦',
    arrived: 'Přiletěla sojka!',
    tamed: 'Sojka je tvoje kamarádka!',
    comes: { by: 'food', place: 'bird-feeder' },
  }),
  squirrel: animal({
    id: 'squirrel',
    name: 'Veverka',
    accusative: 'veverku',
    emoji: '🐿️',
    arrived: 'Přiběhla veverka!',
    tamed: 'Veverka je tvoje kamarádka!',
    comes: { by: 'food', place: 'nut-bowl' },
  }),
  deer: animal({
    id: 'deer',
    name: 'Srnka',
    accusative: 'srnku',
    emoji: '🦌',
    arrived: 'Přišla srnka!',
    tamed: 'Srnka je tvoje kamarádka!',
    comes: { by: 'food', place: 'krmelec' },
  }),
  hare: animal({
    id: 'hare',
    name: 'Zajíc',
    accusative: 'zajíce',
    emoji: '🐇',
    arrived: 'Přiskákal zajíc!',
    tamed: 'Zajíc je tvůj kamarád!',
    comes: { by: 'food', place: 'krmelec' },
  }),
  hedgehog: animal({
    id: 'hedgehog',
    name: 'Ježek',
    accusative: 'ježka',
    emoji: '🦔',
    arrived: 'Přiťapal ježek!',
    tamed: 'Ježek je tvůj kamarád!',
    comes: { by: 'food', place: 'bowl' },
  }),
  badger: animal({
    id: 'badger',
    name: 'Jezevec',
    accusative: 'jezevce',
    emoji: '🦡',
    arrived: 'Přišel jezevec!',
    tamed: 'Jezevec je tvůj kamarád!',
    comes: { by: 'food', place: 'bowl' },
  }),
  snail: animal({
    id: 'snail',
    name: 'Šnek',
    accusative: 'šneka',
    emoji: '🐌',
    arrived: 'Připlazil se šnek!',
    tamed: 'Šnek je tvůj kamarád!',
    comes: { by: 'garden', sign: 'plant' },
  }),
  butterfly: animal({
    id: 'butterfly',
    name: 'Motýl',
    accusative: 'motýla',
    emoji: '🦋',
    arrived: 'Přiletěl motýl!',
    tamed: 'Motýl je tvůj kamarád!',
    comes: { by: 'garden', sign: 'flower-grown' },
  }),
  ladybird: animal({
    id: 'ladybird',
    name: 'Beruška',
    accusative: 'berušku',
    emoji: '🐞',
    arrived: 'Přiletěla beruška!',
    tamed: 'Beruška je tvoje kamarádka!',
    comes: { by: 'garden', sign: 'bush-grown' },
  }),
  mouse: animal({
    id: 'mouse',
    name: 'Myška',
    accusative: 'myšku',
    emoji: '🐭',
    arrived: 'Přiběhla myška!',
    tamed: 'Myška je tvoje kamarádka!',
    comes: { by: 'garden', sign: 'basket' },
  }),
  owlet: animal({
    id: 'owlet',
    name: 'Sovička',
    accusative: 'sovičku',
    emoji: '🦉',
    arrived: 'Přiletěla sovička!',
    tamed: 'Sovička je tvoje kamarádka!',
    comes: { by: 'garden', sign: 'tree-grown' },
  }),
};

export const isAnimal = (v: unknown): v is AnimalId =>
  typeof v === 'string' && (ANIMAL_IDS as readonly string[]).includes(v);

export interface FeedingPlace {
  id: FeedingPlaceId;
  /** "Krmítko". */
  name: string;
  /** "Do krmítka" (where the food goes). */
  into: string;
}

/** The feeding places, each at one place of the world (`src/lib/world/places.ts`). */
export const FEEDING_PLACES: Readonly<Record<FeedingPlaceId, FeedingPlace>> = {
  'bird-feeder': { id: 'bird-feeder', name: 'Krmítko pro ptáčky', into: 'do krmítka' },
  'nut-bowl': { id: 'nut-bowl', name: 'Miska pro veverku', into: 'do misky' },
  krmelec: { id: 'krmelec', name: 'Krmelec', into: 'do krmelce' },
  bowl: { id: 'bowl', name: 'Miska u plotu', into: 'do misky' },
};
export const FEEDING_PLACE_IDS = Object.keys(FEEDING_PLACES) as FeedingPlaceId[];

export interface Food {
  id: string;
  /** "Zrní". */
  name: string;
  /** "zrní" ("Nasypat zrní do krmítka"). */
  accusative: string;
  /** For screen readers; the picture is the drawn produce. */
  emoji: string;
  place: FeedingPlaceId;
  /** The one animal this food brings. */
  animal: AnimalId;
  /**
   * The produce from the basket that is this food (owner, 2026-12-14: every
   * food is grown, never bought; the badger's honey is the beehive's).
   */
  produce: readonly ProduceId[];
}

const RAW: readonly Food[] = [
  {
    id: 'grain',
    name: 'Zrní',
    accusative: 'zrní',
    emoji: '🌾',
    place: 'bird-feeder',
    animal: 'sparrow',
    produce: ['grain'],
  },
  {
    id: 'seeds',
    name: 'Slunečnicová semínka',
    accusative: 'slunečnicová semínka',
    emoji: '🌻',
    place: 'bird-feeder',
    animal: 'tit',
    produce: ['sunflower-seeds'],
  },
  {
    id: 'berries',
    name: 'Bobule',
    accusative: 'bobule',
    emoji: '🍓',
    place: 'bird-feeder',
    animal: 'jay',
    produce: ['currant', 'strawberry'],
  },
  {
    id: 'nuts',
    name: 'Oříšky',
    accusative: 'oříšky',
    emoji: '🥜',
    place: 'nut-bowl',
    animal: 'squirrel',
    produce: ['hazelnut'],
  },
  {
    id: 'hay',
    name: 'Seno',
    accusative: 'seno',
    emoji: '🌿',
    place: 'krmelec',
    animal: 'deer',
    produce: ['hay'],
  },
  {
    id: 'carrot',
    name: 'Mrkev',
    accusative: 'mrkev',
    emoji: '🥕',
    place: 'krmelec',
    animal: 'hare',
    produce: ['carrot'],
  },
  {
    id: 'apple',
    name: 'Jablíčko',
    accusative: 'jablíčko',
    emoji: '🍎',
    place: 'bowl',
    animal: 'hedgehog',
    produce: ['apple'],
  },
  {
    id: 'honey',
    name: 'Med',
    accusative: 'med',
    emoji: '🍯',
    place: 'bowl',
    animal: 'badger',
    produce: ['honey'],
  },
];

export const FOODS: readonly Food[] = RAW;

const FOOD_BY_ID = new Map(FOODS.map((f) => [f.id, f]));
export const getFood = (id: string): Food | undefined => FOOD_BY_ID.get(id);
/** Whether a value names a feeding place. */
export const isFeedingPlace = (v: unknown): v is FeedingPlaceId =>
  typeof v === 'string' && Object.hasOwn(FEEDING_PLACES, v);
/** The food a produce is at a feeding place (it brings that food's animal), or undefined. */
export const foodFor = (place: FeedingPlaceId, produce: string): Food | undefined =>
  FOODS.find((f) => f.place === place && f.produce.includes(produce as ProduceId));
/** The foods of a feeding place, in order. */
export const foodsAt = (place: FeedingPlaceId): Food[] => FOODS.filter((f) => f.place === place);
/** The food that brings an animal (garden animals have none). */
export const foodOf = (id: AnimalId): Food | undefined => FOODS.find((f) => f.animal === id);

/** The garden animals in the order they are checked after a game. */
export const GARDEN_ANIMALS: readonly AnimalId[] = ANIMAL_IDS.filter(
  (id) => ANIMALS[id].comes.by === 'garden',
);

/** Whether a garden sign holds in the garden now. */
export function signHolds(sign: GardenSign, garden: GardenState): boolean {
  const plants = Object.values(garden.areas).flatMap((a) => a.plants);
  const grown = (kind: string) =>
    plants.some((p) => getSeed(p.seed)?.kind === kind && stage(p) === 'grown');
  if (sign === 'plant') return plants.length > 0;
  if (sign === 'basket') return Object.values(garden.basket).some((n) => n > 0);
  return grown(sign === 'flower-grown' ? 'flower' : sign === 'bush-grown' ? 'bush' : 'tree');
}

export interface AnimalsState {
  version: 1;
  /** The food waiting at each feeding place (one at a time). */
  food: Partial<Record<FeedingPlaceId, string>>;
  /** Visits so far, by animal (`TAME_VISITS` makes a friend). */
  visits: Partial<Record<AnimalId, number>>;
  /** The animals that came on `day`, in order (they stay that local day). */
  today: { day: string; ids: AnimalId[] } | null;
}

export function emptyAnimals(): AnimalsState {
  return { version: 1, food: {}, visits: {}, today: null };
}

const clone = (s: AnimalsState): AnimalsState => ({
  version: 1,
  food: { ...s.food },
  visits: { ...s.visits },
  today: s.today && { day: s.today.day, ids: [...s.today.ids] },
});

export const visitsOf = (state: AnimalsState, id: AnimalId): number => state.visits[id] ?? 0;
export const isFriend = (state: AnimalsState, id: AnimalId): boolean =>
  visitsOf(state, id) >= TAME_VISITS;
/** The friends, in `ANIMAL_IDS` order. */
export const friendsOf = (state: AnimalsState): AnimalId[] =>
  ANIMAL_IDS.filter((id) => isFriend(state, id));

/** Food can go in a place only when it is empty. */
export const canFill = (state: AnimalsState, place: FeedingPlaceId): boolean => !state.food[place];

/** Food poured at its place (paying is the purchase's). */
export function fill(state: AnimalsState, foodId: string): AnimalsState {
  const food = getFood(foodId);
  if (!food || !canFill(state, food.place)) return state;
  const next = clone(state);
  next.food[food.place] = food.id;
  return next;
}

/** The animals here on the local day `today` (they stay the day they came). */
export const animalsToday = (state: AnimalsState, today: string): AnimalId[] =>
  state.today?.day === today ? state.today.ids : [];

/**
 * A game finished on the local day `day` with the garden as it is after the
 * game: every feeding place that stands (`open`, `src/lib/world/things.ts`)
 * with food brings its animal (the food eaten), and the first garden animal
 * whose sign holds and who is not here yet that day comes. Each arrival is a
 * visit (`TAME_VISITS` make a friend).
 */
export function visit(
  state: AnimalsState,
  day: string,
  garden: GardenState,
  open: (place: FeedingPlaceId) => boolean,
): AnimalsState {
  const next = clone(state);
  const here = next.today?.day === day ? next.today.ids : [];
  const come = (id: AnimalId) => {
    next.visits[id] = visitsOf(next, id) + 1;
    if (!here.includes(id)) here.push(id);
  };
  for (const place of FEEDING_PLACE_IDS) {
    if (!open(place)) continue;
    const food = next.food[place] && getFood(next.food[place]);
    if (!food) continue;
    delete next.food[place];
    come(food.animal);
  }
  const fromGarden = GARDEN_ANIMALS.find((id) => {
    const c = ANIMALS[id].comes;
    return c.by === 'garden' && !here.includes(id) && signHolds(c.sign, garden);
  });
  if (fromGarden) come(fromGarden);
  if (here.length) next.today = { day, ids: here };
  return next;
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isCount = (v: unknown): v is number =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** A stored animals state parsed strictly (unknown ids dropped); never throws. */
export function normalizeAnimals(raw: unknown): AnimalsState {
  const state = emptyAnimals();
  if (!isRecord(raw) || raw.version !== 1) return state;
  if (isRecord(raw.food))
    for (const place of FEEDING_PLACE_IDS) {
      const id = raw.food[place];
      if (typeof id === 'string' && getFood(id)?.place === place) state.food[place] = id;
    }
  if (isRecord(raw.visits))
    for (const id of ANIMAL_IDS) {
      const n = raw.visits[id];
      if (isCount(n) && n > 0) state.visits[id] = n;
    }
  const t = raw.today;
  if (isRecord(t) && typeof t.day === 'string' && DAY.test(t.day) && Array.isArray(t.ids)) {
    const ids = ANIMAL_IDS.filter((id) => (t.ids as unknown[]).includes(id) && visitsOf(state, id));
    state.today = { day: t.day, ids };
  }
  return state;
}
