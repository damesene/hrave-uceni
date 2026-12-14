/**
 * The garden's data in one module (accounts plan, "Garden v2"): the areas
 * (one per grade), the plants that grow in each, and the produce they bear
 * for the basket. Plain data, so a new plant, area or produce is an entry
 * here; prices and every tuning number are in `src/lib/economy/numbers.ts`
 * (`SEED_PRICE`, `GARDEN`, `COLUMN_TERMS`, `AREA_TERMS`).
 * Relative imports only (the API runs it).
 */
import { plural, type PluralForms } from '../czech.js';
import { GARDEN, SEED_PRICE } from '../economy/numbers.js';

export type PlantKind = 'flower' | 'bush' | 'tree';

export { SEED_PRICE };

/** Cells a plant takes in the bed (2 rows): a flower one, a bush a column, a tree 2 × 2. */
export const FOOTPRINT: Readonly<Record<PlantKind, { cols: number; rows: number }>> = {
  flower: { cols: 1, rows: 1 },
  bush: { cols: 1, rows: 2 },
  tree: { cols: 2, rows: 2 },
};

/**
 * How a plant of a kind is harvested, the one rule for every plant (owner,
 * 2026-12-14: data, not branches): `whole`, picked whole once grown (one
 * produce, its cells free again), else it stays and bears produce every few
 * games; `caredBonus`, one more at the harvest after a drop from the can.
 */
export const HARVEST: Readonly<Record<PlantKind, { whole: boolean; caredBonus: number }>> = {
  flower: { whole: true, caredBonus: 0 },
  bush: { whole: false, caredBonus: 0 },
  tree: { whole: false, caredBonus: 1 },
};

/**
 * What a seed needs, in the child's words, never naming its kind (a carrot is
 * no "kytička"); the sowing dialog shows the footprint as a picture beside it.
 */
export const FIT_TEXT: Record<PlantKind, string> = {
  flower: 'Potřebuje jedno volné políčko.',
  bush: 'Potřebuje celý volný sloupeček.',
  tree: 'Potřebuje volné místo 2 × 2.',
};

/** "1 políčko", "2 políčka", "4 políčka". */
export const CELL_FORMS: PluralForms = ['políčko', 'políčka', 'políček'];

/** The cells a plant of a kind takes, in words: "2 políčka". */
export const cellsText = (kind: PlantKind): string =>
  plural(FOOTPRINT[kind].cols * FOOTPRINT[kind].rows, CELL_FORMS);

/** What the shape adds to the count (the plant's menu: "Zabírá 2 políčka · celý sloupeček"). */
const SHAPE_NOTE: Record<PlantKind, string | null> = {
  flower: null,
  bush: 'celý sloupeček',
  tree: '2 × 2',
};

/** A plant's shape in words, after "Zabírá": "1 políčko", "2 políčka · celý sloupeček". */
export const shapeText = (kind: PlantKind): string =>
  [cellsText(kind), SHAPE_NOTE[kind]].filter(Boolean).join(' · ');

/**
 * What fits at a cell as a size, never a plant's kind (owner: a carrot is no
 * "kytička"): the largest shape that fits, as `shapeText` says it ("4 políčka
 * · 2 × 2"); every smaller one fits too. None: null.
 */
export function fitsText(kinds: readonly PlantKind[]): string | null {
  const largest = (['tree', 'bush', 'flower'] as const).find((k) => kinds.includes(k));
  return largest ? shapeText(largest) : null;
}

export type ProduceId =
  | 'carrot'
  | 'lettuce'
  | 'strawberry'
  | 'currant'
  | 'apple'
  | 'sunflower-seeds'
  | 'grain'
  | 'hay'
  | 'hazelnut'
  | 'leaves'
  | 'honey';

export interface Produce {
  /** "Mrkev". */
  name: string;
  /** "Darovat mrkev". */
  accusative: string;
  emoji: string;
}

/**
 * What the plants bear (and the beehive's honey): the one source of food in
 * the owl's world (owner, 2026-12-14: food is only grown, never bought), for
 * the owl, the friends' wishes and the feeding places.
 */
export const PRODUCE: Record<ProduceId, Produce> = {
  carrot: { name: 'Mrkev', accusative: 'mrkev', emoji: '🥕' },
  lettuce: { name: 'Salát', accusative: 'salát', emoji: '🥬' },
  strawberry: { name: 'Jahody', accusative: 'jahody', emoji: '🍓' },
  currant: { name: 'Rybíz', accusative: 'rybíz', emoji: '🍇' },
  apple: { name: 'Jablíčko', accusative: 'jablíčko', emoji: '🍎' },
  'sunflower-seeds': {
    name: 'Slunečnicová semínka',
    accusative: 'slunečnicová semínka',
    emoji: '🌻',
  },
  grain: { name: 'Zrní', accusative: 'zrní', emoji: '🌾' },
  hay: { name: 'Seno', accusative: 'seno', emoji: '🌿' },
  hazelnut: { name: 'Oříšky', accusative: 'oříšky', emoji: '🥜' },
  leaves: { name: 'Listí', accusative: 'listí', emoji: '🍂' },
  // Not borne by a plant: the beehive gives it (`src/lib/world/things.ts`).
  honey: { name: 'Med', accusative: 'med', emoji: '🍯' },
};

export const isProduce = (v: unknown): v is ProduceId =>
  typeof v === 'string' && Object.hasOwn(PRODUCE, v);

/** The drawing's shape (Plant.svelte draws each at every stage). */
export type PlantShape =
  | 'carrot'
  | 'lettuce'
  | 'strawberry'
  | 'sunflower'
  | 'oats'
  | 'grass'
  | 'round-bush'
  | 'round-tree'
  | 'oak';

export type AreaId = 'flowerbed' | 'meadow';

export interface Seed {
  id: string;
  kind: PlantKind;
  /** Its name ("Jabloň"). */
  name: string;
  /** After "Zasadit" and "Vytrhnout" ("Vytrhnout jabloň?"). */
  accusative: string;
  /** The area it grows in. */
  area: AreaId;
  /**
   * What it bears (owner, 2026-12-14: only useful plants). A tree or a bush
   * bears it every few games and stays; a one-cell plant is ripe once grown
   * and is picked whole (`garden.ts`).
   */
  produce: ProduceId;
  shape: PlantShape;
  /** The drawing's colours (illustration hexes, like the nest's art). */
  colors: { bloom: string; leaf: string; centre?: string };
}

const RAW: readonly Seed[] = [
  // 🌷 Záhonek (grade 1): vegetables, berries and an apple tree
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
    id: 'lettuce',
    kind: 'flower',
    name: 'Salát',
    accusative: 'salát',
    area: 'flowerbed',
    produce: 'lettuce',
    shape: 'lettuce',
    colors: { bloom: '#a3d977', leaf: '#4d9a3a' },
  },
  {
    id: 'strawberry',
    kind: 'flower',
    name: 'Jahody',
    accusative: 'jahody',
    area: 'flowerbed',
    produce: 'strawberry',
    shape: 'strawberry',
    colors: { bloom: '#e11d48', leaf: '#3f8f3a' },
  },
  {
    id: 'currant',
    kind: 'bush',
    name: 'Rybíz',
    accusative: 'rybíz',
    area: 'flowerbed',
    produce: 'currant',
    shape: 'round-bush',
    colors: { bloom: '#dc2626', leaf: '#3c8a3c' },
  },
  {
    id: 'apple',
    kind: 'tree',
    name: 'Jabloň',
    accusative: 'jabloň',
    area: 'flowerbed',
    produce: 'apple',
    shape: 'round-tree',
    colors: { bloom: '#ef4444', leaf: '#4a9a35' },
  },
  // 🌼 Louka (grade 2): seeds, grain, hay, nuts and an oak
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
    id: 'oats',
    kind: 'flower',
    name: 'Oves',
    accusative: 'oves',
    area: 'meadow',
    produce: 'grain',
    shape: 'oats',
    colors: { bloom: '#e9c46a', leaf: '#6b9a3a' },
  },
  {
    id: 'grass',
    kind: 'flower',
    name: 'Tráva',
    accusative: 'trávu',
    area: 'meadow',
    produce: 'hay',
    shape: 'grass',
    colors: { bloom: '#c8b560', leaf: '#4f9a3a' },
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
    produce: 'leaves',
    shape: 'oak',
    colors: { bloom: '#d97706', leaf: '#3b7d2c' },
  },
];

export const SEEDS: readonly Seed[] = RAW;

const BY_ID = new Map(SEEDS.map((s) => [s.id, s]));
export const getSeed = (id: string): Seed | undefined => BY_ID.get(id);

/** The water a can holds (`GARDEN.canSize`). */
export const CAN_SIZE = GARDEN.canSize;

export interface Area {
  id: AreaId;
  /**
   * The grade whose album opens it and widens it; the first area
   * (`FIRST_AREA`) opens free with the first game in any grade and is widened
   * by the album of the grade played (`columnAlbumGrade`).
   */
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
};
export const AREA_IDS = Object.keys(AREAS) as AreaId[];

/**
 * The area the first game opens, in any grade (owner, 2026-12-14: Záhonek
 * always opens before Louka).
 */
export const FIRST_AREA: AreaId = AREA_IDS[0];

/**
 * Whose album widens an area's bed (`COLUMN_TERMS`): the first area's that of
 * the grade it is widened in (the page's, the purchase's `grade`; owner,
 * 2026-12-14), any other area's that of its own grade.
 */
export const columnAlbumGrade = (area: AreaId, grade: string): string =>
  area === FIRST_AREA ? grade : AREAS[area].grade;

export const isAreaId = (v: unknown): v is AreaId =>
  typeof v === 'string' && Object.hasOwn(AREAS, v);

/** The area of a grade, or null (a grade without one). */
export const areaOfGrade = (grade: string): AreaId | null =>
  AREA_IDS.find((id) => AREAS[id].grade === grade) ?? null;

/** The seeds sold in an area, in order. */
export const areaSeeds = (area: AreaId): Seed[] => SEEDS.filter((s) => s.area === area);

/**
 * Where food comes from, in the child's words (owner, 2026-12-14: food is
 * only grown): "Vypěstuj: rybíz nebo jahody 🌱", the beehive's honey
 * "Med nosí včelky z úlu 🐝".
 */
export function growText(produce: readonly ProduceId[]): string {
  const names = SEEDS.filter((s) => produce.includes(s.produce)).map((s) => s.accusative);
  if (!names.length && produce.includes('honey')) return 'Med nosí včelky z úlu 🐝';
  return `Vypěstuj: ${names.join(' nebo ')} 🌱`;
}
