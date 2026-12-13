/**
 * The garden's seeds and areas (accounts plan, F6 decisions, "Garden"):
 * plain data, so a new plant is one entry here and its colours. Prices,
 * unlocks and every tuning number are in `src/lib/economy/numbers.ts`
 * (`SEED_PRICE`, `SEED_UNLOCKS`, `GARDEN`). Relative imports only.
 */
import { GARDEN, SEED_PRICE, SEED_UNLOCKS, type Unlock } from '../economy/numbers.js';

export type PlantKind = 'flower' | 'bush' | 'tree';

/** Waterings (full cans) a plant needs to be fully grown. */
export const WATERINGS_TO_GROW: Readonly<Record<PlantKind, number>> = GARDEN.wateringsToGrow;

export { SEED_PRICE };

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
  /** From `SEED_UNLOCKS`. */
  unlock: Unlock;
  /** The drawing's colours (illustration hexes, like the nest's art). */
  colors: { bloom: string; leaf: string; centre?: string };
}

const RAW: readonly Omit<Seed, 'unlock'>[] = [
  {
    id: 'daisy',
    kind: 'flower',
    name: 'Sedmikráska',
    accusative: 'sedmikrásku',
    colors: { bloom: '#ffffff', leaf: '#4d9a3a', centre: '#facc15' },
  },
  {
    id: 'tulip',
    kind: 'flower',
    name: 'Tulipán',
    accusative: 'tulipán',
    colors: { bloom: '#e11d48', leaf: '#3f8f3a' },
  },
  {
    id: 'sunflower',
    kind: 'flower',
    name: 'Slunečnice',
    accusative: 'slunečnici',
    colors: { bloom: '#fbbf24', leaf: '#3f8f3a', centre: '#7c4a1e' },
  },
  {
    id: 'rose',
    kind: 'bush',
    name: 'Růže',
    accusative: 'růži',
    colors: { bloom: '#f472b6', leaf: '#2f7d3a' },
  },
  {
    id: 'raspberry',
    kind: 'bush',
    name: 'Malina',
    accusative: 'malinu',
    fruit: 'raspberry',
    colors: { bloom: '#dc2626', leaf: '#3c8a3c' },
  },
  {
    id: 'blueberry',
    kind: 'bush',
    name: 'Borůvka',
    accusative: 'borůvku',
    fruit: 'blueberry',
    colors: { bloom: '#4f46e5', leaf: '#2e7a46' },
  },
  {
    id: 'oak',
    kind: 'tree',
    name: 'Dub',
    accusative: 'dub',
    colors: { bloom: '#b45309', leaf: '#3b7d2c' },
  },
  {
    id: 'apple',
    kind: 'tree',
    name: 'Jabloň',
    accusative: 'jabloň',
    fruit: 'apple',
    colors: { bloom: '#ef4444', leaf: '#4a9a35' },
  },
  {
    id: 'cherry',
    kind: 'tree',
    name: 'Třešeň',
    accusative: 'třešeň',
    fruit: 'cherry',
    colors: { bloom: '#be123c', leaf: '#3f8a34' },
  },
];

export const SEEDS: readonly Seed[] = RAW.map((seed) => ({
  ...seed,
  unlock: SEED_UNLOCKS[seed.id] ?? { kind: 'none' },
}));

const BY_ID = new Map(SEEDS.map((s) => [s.id, s]));
export const getSeed = (id: string): Seed | undefined => BY_ID.get(id);

/** The water a can holds (`GARDEN.canSize`). */
export const CAN_SIZE = GARDEN.canSize;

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
