/**
 * The garden's data in one module (accounts plan, "Garden v2"): the areas
 * (one per grade), the plants that grow in each, and the produce they bear
 * for the basket. Plain data, so a new plant, area or produce is an entry
 * here; prices and every tuning number are in `src/lib/economy/numbers.ts`
 * (`SEED_PRICE`, `SEED_UNLOCKS`, `GARDEN`, `COLUMN_TERMS`, `AREA_TERMS`).
 * Relative imports only (the API runs it).
 *
 * Changing this data never takes anything from a child: a plant whose seed
 * is gone, an area no longer listed or a seed moved to another area stay in
 * the stored garden as they are (`normalizeGarden`, CLAUDE.md "How to change
 * garden data safely").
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

/** Cells a plant takes in the bed (2 rows): a flower one, a bush a column, a tree 2 × 2. */
export const FOOTPRINT: Readonly<Record<PlantKind, { cols: number; rows: number }>> = {
  flower: { cols: 1, rows: 1 },
  bush: { cols: 1, rows: 2 },
  tree: { cols: 2, rows: 2 },
};

/** What fits where, in the child's words ("Strom potřebuje volné místo 2 × 2"). */
export const FIT_TEXT: Record<PlantKind, string> = {
  flower: 'Kytička potřebuje jedno volné místo.',
  bush: 'Keř potřebuje celý volný sloupeček.',
  tree: 'Strom potřebuje volné místo 2 × 2.',
};

export type ProduceId =
  | 'cherry'
  | 'carrot'
  | 'sunflower-seeds'
  | 'rosehip'
  | 'hazelnut'
  | 'strawberry'
  | 'currant'
  | 'blueberry'
  | 'apple'
  | 'pear'
  | 'raspberry';

export interface Produce {
  /** "Mrkev". */
  name: string;
  /** "Darovat mrkev". */
  accusative: string;
  emoji: string;
}

/** What the plants bear: for the owl, the friends' wishes and the feeder. */
export const PRODUCE: Record<ProduceId, Produce> = {
  cherry: { name: 'Třešně', accusative: 'třešně', emoji: '🍒' },
  carrot: { name: 'Mrkev', accusative: 'mrkev', emoji: '🥕' },
  'sunflower-seeds': {
    name: 'Slunečnicová semínka',
    accusative: 'slunečnicová semínka',
    emoji: '🌻',
  },
  rosehip: { name: 'Šípky', accusative: 'šípky', emoji: '🌹' },
  hazelnut: { name: 'Oříšky', accusative: 'oříšky', emoji: '🥜' },
  strawberry: { name: 'Jahody', accusative: 'jahody', emoji: '🍓' },
  currant: { name: 'Rybíz', accusative: 'rybíz', emoji: '🍇' },
  blueberry: { name: 'Borůvky', accusative: 'borůvky', emoji: '🫐' },
  apple: { name: 'Jablíčko', accusative: 'jablíčko', emoji: '🍎' },
  pear: { name: 'Hruška', accusative: 'hrušku', emoji: '🍐' },
  raspberry: { name: 'Maliny', accusative: 'maliny', emoji: '🍓' },
};

export const isProduce = (v: unknown): v is ProduceId =>
  typeof v === 'string' && Object.hasOwn(PRODUCE, v);

/** The drawing's shape (Plant.svelte draws each at every stage). */
export type PlantShape =
  | 'tulip'
  | 'daisy'
  | 'sunflower'
  | 'carrot'
  | 'strawberry'
  | 'lily'
  | 'iris'
  | 'round-bush'
  | 'lavender'
  | 'reeds'
  | 'round-tree'
  | 'oak'
  | 'willow';

export type AreaId = 'flowerbed' | 'meadow' | 'pond' | 'orchard';

export interface Seed {
  id: string;
  kind: PlantKind;
  /** Its name ("Jabloň"). */
  name: string;
  /** After "Zasadit" and "Vytrhnout" ("Vytrhnout jabloň?"). */
  accusative: string;
  /** The area it grows in; none for a plant no longer sold (it stays where it was planted). */
  area: AreaId | null;
  /** What a grown plant bears about every 5 games. */
  produce?: ProduceId;
  shape: PlantShape;
  /** From `SEED_UNLOCKS`. */
  unlock: Unlock;
  /** The drawing's colours (illustration hexes, like the nest's art). */
  colors: { bloom: string; leaf: string; centre?: string };
}

type RawSeed = Omit<Seed, 'unlock'>;

const RAW: readonly RawSeed[] = [
  // 🌷 Záhonek (grade 1)
  {
    id: 'tulip',
    kind: 'flower',
    name: 'Tulipán',
    accusative: 'tulipán',
    area: 'flowerbed',
    shape: 'tulip',
    colors: { bloom: '#e11d48', leaf: '#3f8f3a' },
  },
  {
    id: 'daisy',
    kind: 'flower',
    name: 'Sedmikráska',
    accusative: 'sedmikrásku',
    area: 'flowerbed',
    shape: 'daisy',
    colors: { bloom: '#ffffff', leaf: '#4d9a3a', centre: '#facc15' },
  },
  {
    id: 'carrot',
    kind: 'flower',
    name: 'Mrkev',
    accusative: 'mrkev',
    area: 'flowerbed',
    produce: 'carrot',
    shape: 'carrot',
    colors: { bloom: '#f97316', leaf: '#4d9a3a' },
  },
  {
    id: 'lavender',
    kind: 'bush',
    name: 'Levandule',
    accusative: 'levanduli',
    area: 'flowerbed',
    shape: 'lavender',
    colors: { bloom: '#8b5cf6', leaf: '#5b8f5a' },
  },
  {
    id: 'cherry',
    kind: 'tree',
    name: 'Třešeň',
    accusative: 'třešeň',
    area: 'flowerbed',
    produce: 'cherry',
    shape: 'round-tree',
    colors: { bloom: '#be123c', leaf: '#3f8a34' },
  },
  // 🌼 Louka (grade 2)
  {
    id: 'sunflower',
    kind: 'flower',
    name: 'Slunečnice',
    accusative: 'slunečnici',
    area: 'meadow',
    produce: 'sunflower-seeds',
    shape: 'sunflower',
    colors: { bloom: '#fbbf24', leaf: '#3f8f3a', centre: '#7c4a1e' },
  },
  {
    id: 'poppy',
    kind: 'flower',
    name: 'Vlčí mák',
    accusative: 'vlčí mák',
    area: 'meadow',
    shape: 'daisy',
    colors: { bloom: '#dc2626', leaf: '#4d9a3a', centre: '#1f2937' },
  },
  {
    id: 'rosehip',
    kind: 'bush',
    name: 'Šípek',
    accusative: 'šípek',
    area: 'meadow',
    produce: 'rosehip',
    shape: 'round-bush',
    colors: { bloom: '#ea580c', leaf: '#2f7d3a' },
  },
  {
    id: 'hazel',
    kind: 'bush',
    name: 'Líska',
    accusative: 'lísku',
    area: 'meadow',
    produce: 'hazelnut',
    shape: 'round-bush',
    colors: { bloom: '#a16207', leaf: '#4a8a32' },
  },
  {
    id: 'oak',
    kind: 'tree',
    name: 'Dub',
    accusative: 'dub',
    area: 'meadow',
    shape: 'oak',
    colors: { bloom: '#b45309', leaf: '#3b7d2c' },
  },
  // 🪷 Jezírko (grade 3)
  {
    id: 'waterlily',
    kind: 'flower',
    name: 'Leknín',
    accusative: 'leknín',
    area: 'pond',
    shape: 'lily',
    colors: { bloom: '#f9a8d4', leaf: '#2f8f5a', centre: '#facc15' },
  },
  {
    id: 'iris',
    kind: 'flower',
    name: 'Kosatec',
    accusative: 'kosatec',
    area: 'pond',
    shape: 'iris',
    colors: { bloom: '#facc15', leaf: '#3f8f3a' },
  },
  {
    id: 'cattail',
    kind: 'bush',
    name: 'Orobinec',
    accusative: 'orobinec',
    area: 'pond',
    shape: 'reeds',
    colors: { bloom: '#7c4a1e', leaf: '#4d8f3a' },
  },
  {
    id: 'willow',
    kind: 'tree',
    name: 'Vrba',
    accusative: 'vrbu',
    area: 'pond',
    shape: 'willow',
    colors: { bloom: '#a3d977', leaf: '#5a9a3a' },
  },
  // 🍎 Sad (grade 4)
  {
    id: 'strawberry',
    kind: 'flower',
    name: 'Jahody',
    accusative: 'jahody',
    area: 'orchard',
    produce: 'strawberry',
    shape: 'strawberry',
    colors: { bloom: '#e11d48', leaf: '#3f8f3a' },
  },
  {
    id: 'currant',
    kind: 'bush',
    name: 'Rybíz',
    accusative: 'rybíz',
    area: 'orchard',
    produce: 'currant',
    shape: 'round-bush',
    colors: { bloom: '#dc2626', leaf: '#3c8a3c' },
  },
  {
    id: 'blueberry',
    kind: 'bush',
    name: 'Borůvky',
    accusative: 'borůvky',
    area: 'orchard',
    produce: 'blueberry',
    shape: 'round-bush',
    colors: { bloom: '#4f46e5', leaf: '#2e7a46' },
  },
  {
    id: 'apple',
    kind: 'tree',
    name: 'Jabloň',
    accusative: 'jabloň',
    area: 'orchard',
    produce: 'apple',
    shape: 'round-tree',
    colors: { bloom: '#ef4444', leaf: '#4a9a35' },
  },
  {
    id: 'pear',
    kind: 'tree',
    name: 'Hrušeň',
    accusative: 'hrušeň',
    area: 'orchard',
    produce: 'pear',
    shape: 'round-tree',
    colors: { bloom: '#a3b818', leaf: '#3f8a34' },
  },
  // No longer sold (the first garden had them): they keep growing where they are.
  {
    id: 'rose',
    kind: 'bush',
    name: 'Růže',
    accusative: 'růži',
    area: null,
    shape: 'round-bush',
    colors: { bloom: '#f472b6', leaf: '#2f7d3a' },
  },
  {
    id: 'raspberry',
    kind: 'bush',
    name: 'Malina',
    accusative: 'malinu',
    area: null,
    produce: 'raspberry',
    shape: 'round-bush',
    colors: { bloom: '#dc2626', leaf: '#3c8a3c' },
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

export interface Area {
  id: AreaId;
  /** The grade whose album opens it (and whose first game opens it free). */
  grade: string;
  name: string;
  /** "Otevřít louku". */
  accusative: string;
  emoji: string;
}

/** In order: one per grade (owner, "Garden v2"). */
export const AREAS: Record<AreaId, Area> = {
  flowerbed: { id: 'flowerbed', grade: '1', name: 'Záhonek', accusative: 'záhonek', emoji: '🌷' },
  meadow: { id: 'meadow', grade: '2', name: 'Louka', accusative: 'louku', emoji: '🌼' },
  pond: { id: 'pond', grade: '3', name: 'Jezírko', accusative: 'jezírko', emoji: '🪷' },
  orchard: { id: 'orchard', grade: '4', name: 'Sad', accusative: 'sad', emoji: '🍎' },
};
export const AREA_IDS = Object.keys(AREAS) as AreaId[];

export const isAreaId = (v: unknown): v is AreaId =>
  typeof v === 'string' && Object.hasOwn(AREAS, v);

/** The area of a grade, or null (a grade without one). */
export const areaOfGrade = (grade: string): AreaId | null =>
  AREA_IDS.find((id) => AREAS[id].grade === grade) ?? null;

/** The seeds sold in an area, in order. */
export const areaSeeds = (area: AreaId): Seed[] => SEEDS.filter((s) => s.area === area);
