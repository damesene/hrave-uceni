/**
 * The garden's seeds and areas (accounts plan, F6 decisions, "Garden"):
 * plain data, so a new plant is one entry here and its colours, and the
 * numbers can be tuned without touching the rules (garden.ts). Relative
 * imports only.
 */
import type { UnlockRule } from '../nest/catalogue.js';

export type PlantKind = 'flower' | 'bush' | 'tree';

/** Waterings (full cans) a plant needs to be fully grown: a flower blooms after 1, a bush 2, a tree 4. */
export const WATERINGS_TO_GROW: Record<PlantKind, number> = { flower: 1, bush: 2, tree: 4 };

/** Prices in acorns (owner, F6: flower 2, bush 5, tree 10). */
export const SEED_PRICE: Record<PlantKind, number> = { flower: 2, bush: 5, tree: 10 };

export const KIND_NAMES: Record<PlantKind, string> = {
  flower: 'Kytička',
  bush: 'Keř',
  tree: 'Strom',
};

export type FruitId = 'apple' | 'cherry' | 'raspberry' | 'blueberry';

export const FRUITS: Record<FruitId, { name: string; emoji: string }> = {
  apple: { name: 'Jablíčko', emoji: '🍎' },
  cherry: { name: 'Třešně', emoji: '🍒' },
  raspberry: { name: 'Maliny', emoji: '🍓' },
  blueberry: { name: 'Borůvky', emoji: '🫐' },
};

export interface Seed {
  id: string;
  kind: PlantKind;
  /** Its name ("Jabloň"). */
  name: string;
  /** After "Vytrhnout" ("Vytrhnout jabloň?"). */
  accusative: string;
  /** The fruit a grown plant bears about every 5 games; none for a flower or a plain bush or tree. */
  fruit?: FruitId;
  unlock: UnlockRule;
  /** The drawing's colours (illustration hexes, like the nest's art). */
  colors: { bloom: string; leaf: string; centre?: string };
}

const none: UnlockRule = { kind: 'none' };

export const SEEDS: readonly Seed[] = [
  {
    id: 'daisy',
    kind: 'flower',
    name: 'Sedmikráska',
    accusative: 'sedmikrásku',
    unlock: none,
    colors: { bloom: '#ffffff', leaf: '#4d9a3a', centre: '#facc15' },
  },
  {
    id: 'tulip',
    kind: 'flower',
    name: 'Tulipán',
    accusative: 'tulipán',
    unlock: none,
    colors: { bloom: '#e11d48', leaf: '#3f8f3a' },
  },
  {
    id: 'sunflower',
    kind: 'flower',
    name: 'Slunečnice',
    accusative: 'slunečnici',
    unlock: { kind: 'known-words', count: 10 },
    colors: { bloom: '#fbbf24', leaf: '#3f8f3a', centre: '#7c4a1e' },
  },
  {
    id: 'rose',
    kind: 'bush',
    name: 'Růže',
    accusative: 'růži',
    unlock: none,
    colors: { bloom: '#f472b6', leaf: '#2f7d3a' },
  },
  {
    id: 'raspberry',
    kind: 'bush',
    name: 'Malina',
    accusative: 'malinu',
    fruit: 'raspberry',
    unlock: none,
    colors: { bloom: '#dc2626', leaf: '#3c8a3c' },
  },
  {
    id: 'blueberry',
    kind: 'bush',
    name: 'Borůvka',
    accusative: 'borůvku',
    fruit: 'blueberry',
    unlock: { kind: 'known-facts', count: 20 },
    colors: { bloom: '#4f46e5', leaf: '#2e7a46' },
  },
  {
    id: 'oak',
    kind: 'tree',
    name: 'Dub',
    accusative: 'dub',
    unlock: none,
    colors: { bloom: '#b45309', leaf: '#3b7d2c' },
  },
  {
    id: 'apple',
    kind: 'tree',
    name: 'Jabloň',
    accusative: 'jabloň',
    fruit: 'apple',
    unlock: none,
    colors: { bloom: '#ef4444', leaf: '#4a9a35' },
  },
  {
    id: 'cherry',
    kind: 'tree',
    name: 'Třešeň',
    accusative: 'třešeň',
    fruit: 'cherry',
    unlock: { kind: 'known-words', count: 30 },
    colors: { bloom: '#be123c', leaf: '#3f8a34' },
  },
];

const BY_ID = new Map(SEEDS.map((s) => [s.id, s]));
export const getSeed = (id: string): Seed | undefined => BY_ID.get(id);

/** Plots: 6 at the start, 6 more per completed album page, at most 24 per grade. */
export const START_PLOTS = 6;
export const PLOTS_PER_PAGE = 6;
export const MAX_PLOTS = 24;

/** The water a can holds: one practice question one drop, a full can grows every plant a step. */
export const CAN_SIZE = 5;
/** A weed about every 4th game, at most 3 at once. */
export const WEED_EVERY = 4;
export const MAX_WEEDS = 3;
/** Fruit about every 5th game, at most this many waiting on a plant. */
export const FRUIT_EVERY = 5;
export const MAX_FRUIT = 3;

/**
 * The garden areas: each grade opens its own (owner: grade 2 meadow, grade 3
 * pond, grade 4 orchard). Grade 1 has the meadow too (the app's first
 * grade; the plan names areas from grade 2). Pond and orchard are hooks for
 * grades the app does not have yet: an area needs its backdrop in
 * GardenScene before a grade uses it.
 */
export type AreaId = 'meadow' | 'pond' | 'orchard';
export const AREAS: Record<AreaId, { name: string }> = {
  meadow: { name: 'Louka' },
  pond: { name: 'U rybníčka' },
  orchard: { name: 'Sad' },
};
export const GRADE_AREAS: Record<string, AreaId> = {
  '1': 'meadow',
  '2': 'meadow',
  '3': 'pond',
  '4': 'orchard',
};
export const areaOf = (grade: string): AreaId => GRADE_AREAS[grade] ?? 'meadow';
