/**
 * The garden (accounts plan, "Garden v2"): one per account, made of areas,
 * one per grade (`AREAS` in seeds.ts), kept in the wallet
 * (`src/lib/economy/yard.ts`). Each area is a bed of 2 rows and 1 to 6
 * columns: a flower takes a cell, a bush a column, a tree 2 × 2. The can,
 * the weeds and the basket are the garden's, shared by its areas. Pure
 * functions over `GardenState`: every operation returns a new state, never
 * throws, and nothing here reads the clock. The API, the browser and
 * `user:rebuild` run them alike, driven by the games of the ledger
 * (`yard.ts`). Relative imports only.
 *
 * - The first area (`FIRST_AREA`, Záhonek) opens free with the first game in
 *   any grade (`openFirstArea`); further areas and columns are bought
 *   (`kinds/area.ts`, `kinds/column.ts`).
 * - Plants grow by drops (`GARDEN.dropsToGrow`: a flower 2, a bush 4, a
 *   tree 8): the child pours the can on a plant of their choice, a drop at a
 *   time (`pour`, a free change), and every game played elsewhere is one
 *   drop's growth on every plant ("sunshine"). The can fills only with right
 *   answers of a watering round (`water`). Nothing wilts, dies or shrinks.
 * - Every 4th game a weed comes up (at most 3) in a cell (owner,
 *   2026-12-14): at a plant first, the area with the fewest weeds first and
 *   in it the first plant without one (by column, then row), on a free cell
 *   only when every plant has one (`nextWeedSpot`). A weeded plant takes no
 *   drop, does not grow in the sun, bears nothing and cannot be picked; a
 *   weeded free cell cannot be sown. A weed moves with its plant and stays
 *   in its cell when the plant is pulled out or picked. Pulling it (its
 *   question answered right, `pullWeed`) frees the place. Which item it asks
 *   about is chosen when it is shown (`weedCandidates`).
 * - Every plant bears produce (only useful plants, owner 2026-12-14). A
 *   grown tree or bush bears it every 5th game (at most 3 waiting; every 3rd
 *   in the area of a beehive built) and stays;
 *   a tree watered since its last harvest gives one more. A one-cell plant
 *   is ripe as soon as it is grown and is picked whole: its produce goes to
 *   the basket and its cell is free to sow again. Picked produce goes to the
 *   basket (at most 10 of a kind, never spoils).
 * - `normalizeGarden` parses a stored garden strictly: what the data does not
 *   know (an area, a seed, a produce) or what does not fit is dropped. (The
 *   app is in development and nobody has data yet; once real children use it,
 *   changes to this data must keep what is stored.)
 */
import { GARDEN } from '../economy/numbers.js';
import {
  AREA_IDS,
  FIRST_AREA,
  areaSeeds,
  FOOTPRINT,
  HARVEST,
  isAreaId,
  getSeed,
  isProduce,
  type AreaId,
  type PlantKind,
  type ProduceId,
  type Seed,
} from './seeds.js';

export interface Plant {
  seed: string;
  /** Its top left cell (a bush and a tree start in row 0). */
  col: number;
  row: number;
  /** Drops grown (0 a seed in the ground; `GARDEN.dropsToGrow` of its kind fully grown). */
  growth: number;
  /** Produce waiting on a grown tree or bush (a one-cell plant is ripe once grown: always 0). */
  produce: number;
  /** Poured on since the last harvest: a tree gives one more. */
  cared: boolean;
}

export interface AreaState {
  /** Columns open (2 cells each); never fewer than once opened. */
  columns: number;
  plants: Plant[];
}

export interface GardenState {
  version: 2;
  /** The areas open, by area id. */
  areas: Record<string, AreaState>;
  /** Drops in the can (0 to `canSize`), poured by the child. */
  water: number;
  /** Games counted as sunshine (weeds and produce follow this count). */
  games: number;
  /** Weeds up (at most `maxWeeds`), in the order they came, each in its cell. */
  weeds: WeedSpot[];
  /** Produce picked, by produce id. */
  basket: Record<string, number>;
}

/** A cell of an area's bed. */
export interface Cell {
  area: string;
  col: number;
  row: number;
}

/**
 * A weed (owner, 2026-12-14): its own cell, placed once when it came and
 * never moved (at a plant: the plant's top left cell then), and `at`, the
 * garden's game count when it came; the cell and `at` are the weed's
 * identity (its question names the cell, its item is chosen from both).
 */
export interface WeedSpot extends Cell {
  at: number;
}

/** A cell as one word, for URLs, variants and test ids: `flowerbed-0-1`. */
export const cellKey = (c: Cell): string => `${c.area}-${c.col}-${c.row}`;
const CELL_KEY = /^([a-z]+)-(\d)-(\d)$/;
/** `cellKey` read back (strictly), or null. */
export function parseCellKey(key: string): Cell | null {
  const m = CELL_KEY.exec(key);
  return m ? { area: m[1], col: Number(m[2]), row: Number(m[3]) } : null;
}

export type Stage = 'seed' | 'sprout' | 'young' | 'grown';

export function emptyGarden(): GardenState {
  return { version: 2, areas: {}, water: 0, games: 0, weeds: [], basket: {} };
}

/** A plant's kind (a seed the data does not know never gets into a garden). */
export const plantKind = (plant: Pick<Plant, 'seed'>): PlantKind =>
  getSeed(plant.seed)?.kind ?? 'flower';

/** The cells a plant takes (`col,row`). */
export function cellsOf(plant: Pick<Plant, 'seed' | 'col' | 'row'>): [number, number][] {
  const { cols, rows } = FOOTPRINT[plantKind(plant)];
  const cells: [number, number][] = [];
  for (let c = 0; c < cols; c++)
    for (let r = 0; r < rows; r++) cells.push([plant.col + c, plant.row + r]);
  return cells;
}

/** The plant covering a cell, or -1. */
export function plantAt(area: AreaState, col: number, row: number): number {
  return area.plants.findIndex((p) => cellsOf(p).some(([c, r]) => c === col && r === row));
}

/** The areas open, in data order. */
export function openAreas(state: GardenState): AreaId[] {
  return AREA_IDS.filter((id) => state.areas[id]);
}

export const hasArea = (state: GardenState, area: string): boolean =>
  Object.hasOwn(state.areas, area);

/** Drops a plant of this seed needs to be grown. */
export const fullGrowth = (seed: Pick<Seed, 'kind'>): number => GARDEN.dropsToGrow[seed.kind];

export function stage(plant: Pick<Plant, 'seed' | 'growth'>): Stage {
  const full = fullGrowth({ kind: plantKind(plant) });
  if (plant.growth <= 0) return 'seed';
  if (plant.growth >= full) return 'grown';
  return plant.growth * 2 <= full ? 'sprout' : 'young';
}

/** Drops still needed (a game's sunshine counts as one), 0 when grown. */
export const dropsLeft = (plant: Pick<Plant, 'seed' | 'growth'>): number =>
  Math.max(0, fullGrowth({ kind: plantKind(plant) }) - plant.growth);

const cloneArea = (a: AreaState): AreaState => ({
  columns: a.columns,
  plants: a.plants.map((p) => ({ ...p })),
});
const clone = (s: GardenState): GardenState => ({
  ...s,
  areas: Object.fromEntries(Object.entries(s.areas).map(([id, a]) => [id, cloneArea(a)])),
  weeds: s.weeds.map((w) => ({ ...w })),
  basket: { ...s.basket },
});

const allPlants = (s: GardenState): Plant[] => Object.values(s.areas).flatMap((a) => a.plants);

/** The weed in a cell (its index in `weeds`), or -1. */
export function weedAt(state: GardenState, area: string, col: number, row: number): number {
  return state.weeds.findIndex((w) => w.area === area && w.col === col && w.row === row);
}

/**
 * Whether a weed stands in one of a plant's cells (or the cells a plant would
 * take): the one rule by which weeds block (owner, 2026-12-14), used alike by
 * watering (`canPour`), growth and bearing (`sunshine`), picking (`harvest`),
 * sowing (`canSow`) and moving (`moveTarget`).
 */
export function weeded(
  state: GardenState,
  area: string,
  plant: Pick<Plant, 'seed' | 'col' | 'row'>,
): boolean {
  return cellsOf(plant).some(([c, r]) => weedAt(state, area, c, r) >= 0);
}

/** The plant a weed stands at (its index in its area), or -1 (a free cell). */
export const weedPlant = (state: GardenState, weed: WeedSpot): number => {
  const a = state.areas[weed.area];
  return a ? plantAt(a, weed.col, weed.row) : -1;
};

/**
 * Where the next weed comes up (owner, 2026-12-14), deterministic: at a
 * plant without a weed first, in the open area with the fewest weeds
 * (ties in data order), its first such plant by column, then row (the weed
 * in its top left cell); only when every plant has one, a free cell without
 * a weed, chosen alike. Null when there is no such place.
 */
export function nextWeedSpot(state: GardenState): WeedSpot | null {
  const count = (area: string) => state.weeds.filter((w) => w.area === area).length;
  const areas = openAreas(state).sort((a, b) => count(a) - count(b));
  const byPlace = (a: { col: number; row: number }, b: { col: number; row: number }) =>
    a.col - b.col || a.row - b.row;
  for (const area of areas) {
    const plants = [...state.areas[area].plants].sort(byPlace);
    const p = plants.find((x) => !weeded(state, area, x));
    if (p) return { area, col: p.col, row: p.row, at: state.games };
  }
  for (const area of areas) {
    const a = state.areas[area];
    for (let col = 0; col < a.columns; col++)
      for (let row = 0; row < GARDEN.rows; row++)
        if (plantAt(a, col, row) < 0 && weedAt(state, area, col, row) < 0)
          return { area, col, row, at: state.games };
  }
  return null;
}

/** Every plant without a weed `drops` on, never past grown. */
function grow(state: GardenState, drops: number): void {
  for (const [id, area] of Object.entries(state.areas))
    for (const plant of area.plants) {
      const full = fullGrowth({ kind: plantKind(plant) });
      if (plant.growth < full && !weeded(state, id, plant))
        plant.growth = Math.min(full, plant.growth + drops);
    }
}

/** An area opened with its first column (nothing changes when it is open). */
export function openArea(state: GardenState, area: AreaId): GardenState {
  if (hasArea(state, area)) return state;
  const next = clone(state);
  next.areas[area] = { columns: GARDEN.startColumns, plants: [] };
  return next;
}

/**
 * A game, of any grade, in a garden with no area yet: the first area
 * (`FIRST_AREA`, Záhonek) opens free (owner, 2026-12-14: Záhonek always
 * opens before Louka).
 */
export function openFirstArea(state: GardenState): GardenState {
  if (Object.keys(state.areas).length > 0) return state;
  return openArea(state, FIRST_AREA);
}

/** One column more in an open area, at most `maxColumns`. */
export function addColumn(state: GardenState, area: string): GardenState {
  const a = state.areas[area];
  if (!a || a.columns >= GARDEN.maxColumns) return state;
  const next = clone(state);
  next.areas[area].columns++;
  return next;
}

/** A beehive standing in the world (`src/lib/world/things.ts`): the area its bees pollinate. */
export interface Hive {
  area: string;
}

/** Whether a plant is picked whole once grown, not every few games (`HARVEST`). */
export const pickedWhole = (plant: Pick<Plant, 'seed'>): boolean => HARVEST[plantKind(plant)].whole;

/** How often a tree or bush in an area bears: every `fruitEvery` games, with the beehive's bees every `pollinatedFruitEvery`. */
export const fruitEvery = (area: string, hive: Hive | null): number =>
  hive?.area === area ? GARDEN.pollinatedFruitEvery : GARDEN.fruitEvery;

/**
 * Games until a grown tree or bush in `area` bears next (1 when the next game
 * does), from the garden's game count.
 */
export function gamesToFruit(state: GardenState, area: string, hive: Hive | null): number {
  const every = fruitEvery(area, hive);
  return every - (state.games % every);
}

/**
 * One game played elsewhere: the sun shines and every plant grows a drop's worth; every 4th
 * game a weed comes up (at most 3), every 5th produce on every grown tree and
 * bush (at most 3 waiting). With a beehive (`hive`), its area's
 * plants bear every 3rd game instead (`pollinatedFruitEvery`); its honey is
 * the hive's own (`tickYard`, `makeHoney`).
 */
export function sunshine(state: GardenState, hive: Hive | null = null): GardenState {
  const next = clone(state);
  next.games++;
  grow(next, 1);
  for (const [id, area] of Object.entries(next.areas)) {
    if (next.games % fruitEvery(id, hive) !== 0) continue;
    for (const plant of area.plants)
      if (
        !pickedWhole(plant) &&
        stage(plant) === 'grown' &&
        plant.produce < GARDEN.maxFruit &&
        !weeded(next, id, plant)
      )
        plant.produce++;
  }
  // The weed comes after the sun: it blocks from the next game on.
  if (next.games % GARDEN.weedEvery === 0 && next.weeds.length < GARDEN.maxWeeds) {
    const spot = nextWeedSpot(next);
    if (spot) next.weeds.push(spot);
  }
  return next;
}

/**
 * What picking a plant gives, by its kind's `HARVEST`: picked whole, one once
 * grown; else its produce waiting and, cared for, `caredBonus` more.
 */
export function harvestYield(plant: Plant): number {
  if (!getSeed(plant.seed)) return 0;
  const rule = HARVEST[plantKind(plant)];
  if (rule.whole) return stage(plant) === 'grown' ? 1 : 0;
  if (plant.produce <= 0) return 0;
  return plant.produce + (plant.cared ? rule.caredBonus : 0);
}

/** Produce waiting on the plants (the "dozrála úroda" line). */
export const fruitWaiting = (state: GardenState): number =>
  allPlants(state).reduce((n, p) => n + harvestYield(p), 0);

/**
 * Water from a watering round: a drop per right answer (a wrong one adds
 * nothing), up to a full can. The child pours it (`pour`).
 */
export function water(state: GardenState, right: number): GardenState {
  const drops = Math.max(0, Math.floor(right));
  if (drops === 0 || state.water >= GARDEN.canSize) return state;
  return { ...clone(state), water: Math.min(GARDEN.canSize, state.water + drops) };
}

/** Why a drop cannot be poured on a place (`canPour`). */
export type PourRefusal = 'empty' | 'none' | 'grown' | 'weed';

/** Whether a drop can go on the plant covering (col, row): the can has water and the plant still grows. */
export function canPour(
  state: GardenState,
  area: string,
  col: number,
  row: number,
): { ok: true } | { ok: false; reason: PourRefusal } {
  const a = state.areas[area];
  const i = a ? plantAt(a, col, row) : -1;
  if (!a || i < 0) return { ok: false, reason: 'none' };
  if (weeded(state, area, a.plants[i])) return { ok: false, reason: 'weed' };
  if (state.water <= 0) return { ok: false, reason: 'empty' };
  if (stage(a.plants[i]) === 'grown') return { ok: false, reason: 'grown' };
  return { ok: true };
}

/**
 * One drop from the can on the plant covering (col, row) (free, the child's
 * choice): it grows a drop and is cared for (a tree gives one more at harvest).
 */
export function pour(state: GardenState, area: string, col: number, row: number): GardenState {
  if (!canPour(state, area, col, row).ok) return state;
  const next = clone(state);
  const a = next.areas[area];
  const plant = a.plants[plantAt(a, col, row)];
  plant.growth = Math.min(fullGrowth({ kind: plantKind(plant) }), plant.growth + 1);
  plant.cared = true;
  next.water--;
  return next;
}

/** Every plant a step of two drops (the dev panel's "🌱 Vyrůst"). */
export const growStep = (state: GardenState): GardenState => {
  const next = clone(state);
  grow(next, 2);
  return next;
};

/**
 * A weed's question answered right: the weed in that cell pulled, its place
 * free; every other weed stays in its cell (owner, 2026-12-14).
 */
export function pullWeed(state: GardenState, cell: Cell): GardenState {
  const i = weedAt(state, cell.area, cell.col, cell.row);
  if (i < 0) return state;
  return { ...clone(state), weeds: state.weeds.filter((_, k) => k !== i) };
}

/** Room in the basket for a produce (at most `basketMax` of a kind). */
export const basketRoom = (state: GardenState, produce: string): number =>
  Math.max(0, GARDEN.basketMax - (state.basket[produce] ?? 0));

/**
 * Puts up to `n` of a produce in the basket, as much as there is room for:
 * the one way into the basket, for a plant's harvest and the hive's honey
 * alike. Gives the garden and how many went in (0: the same garden).
 */
export function putInBasket(
  state: GardenState,
  produce: string,
  n: number,
): { garden: GardenState; put: number } {
  const put = Math.min(Math.max(0, Math.floor(n)), basketRoom(state, produce));
  if (put === 0) return { garden: state, put };
  const garden = clone(state);
  garden.basket[produce] = (garden.basket[produce] ?? 0) + put;
  return { garden, put };
}

/**
 * Picks the plant covering a cell into the basket (free): as much as there is
 * room for; what does not fit stays on the plant. A one-cell plant is picked
 * whole: its cell is free again.
 */
export function harvest(state: GardenState, area: string, col: number, row: number): GardenState {
  const a = state.areas[area];
  const i = a ? plantAt(a, col, row) : -1;
  if (i < 0) return state;
  const plant = a.plants[i];
  if (weeded(state, area, plant)) return state;
  const seed = getSeed(plant.seed);
  if (!seed) return state;
  const { garden: next, put: picked } = putInBasket(state, seed.produce, harvestYield(plant));
  if (picked === 0) return state;
  if (pickedWhole(plant)) {
    next.areas[area].plants.splice(i, 1);
    return next;
  }
  // Taken from the plant first, the cared-for tree's one more last.
  const fromPlant = Math.min(plant.produce, picked);
  next.areas[area].plants[i] = {
    ...plant,
    produce: plant.produce - fromPlant,
    cared: fromPlant === plant.produce ? false : plant.cared,
  };
  return next;
}

/** Takes one of `produce` from the basket (for the owl, a wish, the feeder). */
export function takeFromBasket(state: GardenState, produce: string): GardenState {
  if (!state.basket[produce]) return state;
  const next = clone(state);
  next.basket[produce]--;
  if (next.basket[produce] === 0) delete next.basket[produce];
  return next;
}

/** The first of `wanted` in the basket, or null. */
export const inBasket = (state: GardenState, wanted: readonly string[]): string | null =>
  wanted.find((p) => (state.basket[p] ?? 0) > 0) ?? null;

/**
 * Whether `seed` fits with its top left cell at (col, row) of an open area
 * (`ignore`: a plant being moved). Weeds do not count here (a plant moved
 * onto a weed's cell takes the weed); sowing checks them (`canSow`).
 */
export function fits(
  state: GardenState,
  area: string,
  seedId: string,
  col: number,
  row: number,
  ignore = -1,
): boolean {
  const a = state.areas[area];
  const seed = getSeed(seedId);
  if (!a || !seed || !Number.isInteger(col) || !Number.isInteger(row)) return false;
  const { cols, rows } = FOOTPRINT[seed.kind];
  if (col < 0 || row < 0 || col + cols > a.columns || row + rows > GARDEN.rows) return false;
  for (let c = col; c < col + cols; c++)
    for (let r = row; r < row + rows; r++) {
      const at = plantAt(a, c, r);
      if (at >= 0 && at !== ignore) return false;
    }
  return true;
}

/**
 * Where a seed goes when the child taps a cell: the top left cell of a free
 * place of its size covering that cell (a bush the column, a tree the 2 × 2
 * to the right, else to the left) with no weed in it (`canSow`), or null
 * when it does not fit there.
 */
export function placeAt(
  state: GardenState,
  area: string,
  seedId: string,
  col: number,
  row: number,
): { col: number; row: number } | null {
  const seed = getSeed(seedId);
  if (!seed) return null;
  const { cols, rows } = FOOTPRINT[seed.kind];
  for (let dc = 0; dc < cols; dc++)
    for (let dr = 0; dr < rows; dr++) {
      const c = col - dc;
      const r = row - dr;
      if (canSow(state, area, seedId, c, r)) return { col: c, row: r };
    }
  return null;
}

/** The kinds of plant that fit when the child taps a cell (`placeAt`, by the area's seeds). */
export function kindsAt(state: GardenState, area: string, col: number, row: number): PlantKind[] {
  if (!isAreaId(area)) return [];
  return (['flower', 'bush', 'tree'] as const).filter((kind) => {
    const seed = areaSeeds(area).find((s) => s.kind === kind);
    return !!seed && placeAt(state, area, seed.id, col, row) !== null;
  });
}

/** Whether a seed can be sown anywhere in the area. */
export function fitsAnywhere(state: GardenState, area: string, seedId: string): boolean {
  const a = state.areas[area];
  if (!a) return false;
  for (let c = 0; c < a.columns; c++)
    for (let r = 0; r < GARDEN.rows; r++) if (canSow(state, area, seedId, c, r)) return true;
  return false;
}

/** Whether a seed can be sown there: it fits and no weed stands in its cells (owner, 2026-12-14). */
export function canSow(
  state: GardenState,
  area: string,
  seedId: string,
  col: number,
  row: number,
): boolean {
  if (!fits(state, area, seedId, col, row)) return false;
  return !weeded(state, area, { seed: seedId, col, row });
}

/** A seed planted with its top left cell at (col, row) (paying is the purchase's, `kinds/seed.ts`). */
export function plant(
  state: GardenState,
  area: string,
  seedId: string,
  col: number,
  row: number,
): GardenState {
  if (!canSow(state, area, seedId, col, row)) return state;
  const next = clone(state);
  next.areas[area].plants.push({ seed: seedId, col, row, growth: 0, produce: 0, cared: false });
  return next;
}

/** Pulls out the plant covering a cell (the child's choice, after a confirm): the seed is gone. */
export function removePlant(
  state: GardenState,
  area: string,
  col: number,
  row: number,
): GardenState {
  const a = state.areas[area];
  const i = a ? plantAt(a, col, row) : -1;
  if (i < 0) return state;
  const next = clone(state);
  next.areas[area].plants.splice(i, 1);
  return next;
}

/** Why a plant cannot move to a place (`moveTarget`), in the child's words by `MOVE_TEXT`. */
export type MoveRefusal = 'none' | 'here' | 'outside' | 'room' | 'weed';

/** The short reason shown on a place a plant cannot move to. */
export const MOVE_TEXT: Readonly<Record<Exclude<MoveRefusal, 'none'>, string>> = {
  here: 'Tady už roste.',
  outside: 'Sem se nevejde.',
  room: 'Ostatní rostlinky by se pak nevešly.',
  weed: 'Nejdřív vytrhni plevel 🌿',
};

/** One plant's move: its index in the area and its new top left cell. */
export interface PlantMove {
  index: number;
  col: number;
  row: number;
}

// A bed as a bit mask: the cell (col, row) is bit col * rows + row (at most
// 6 × 2 = 12 bits). A bush and a tree span every row of the bed (2), which
// `canPack` relies on.
const bit = (c: number, r: number) => 1 << (c * GARDEN.rows + r);
function blockMask(kind: PlantKind, col: number, row: number): number {
  const { cols, rows } = FOOTPRINT[kind];
  let m = 0;
  for (let c = col; c < col + cols; c++) for (let r = row; r < row + rows; r++) m |= bit(c, r);
  return m;
}
/** Every top left cell a block of `kind` can take in a bed of `columns`, left to right, top to bottom. */
function blocks(kind: PlantKind, columns: number): [number, number][] {
  const { cols, rows } = FOOTPRINT[kind];
  const out: [number, number][] = [];
  for (let c = 0; c + cols <= columns; c++)
    for (let r = 0; r + rows <= GARDEN.rows; r++) out.push([c, r]);
  return out;
}

/**
 * Whether `trees`, `bushes` and `flowers` still fit in a bed of `columns`
 * where `taken` is used, exactly: a tree needs two free columns side by side,
 * a bush one free column, a flower a free cell; how many cells are left over
 * does not depend on where the trees and bushes go.
 */
function canPack(
  taken: number,
  columns: number,
  trees: number,
  bushes: number,
  flowers: number,
): boolean {
  const all = (1 << GARDEN.rows) - 1;
  let freeCols = 0;
  let pairs = 0;
  let run = 0;
  let cells = 0;
  for (let c = 0; c < columns; c++) {
    const col = (taken >> (c * GARDEN.rows)) & all;
    for (let r = 0; r < GARDEN.rows; r++) if (!(col & (1 << r))) cells++;
    if (col === 0) {
      freeCols++;
      run++;
    } else {
      pairs += Math.floor(run / 2);
      run = 0;
    }
  }
  pairs += Math.floor(run / 2);
  return (
    pairs >= trees && freeCols - 2 * trees >= bushes && cells - 4 * trees - 2 * bushes >= flowers
  );
}

const KIND_ORDER: Record<PlantKind, number> = { tree: 0, bush: 1, flower: 2 };

/** A placement found: how far the others moved, and where every plant stands (by index, `col * rows + row`). */
interface Found {
  distance: number;
  at: number[];
}
const better = (a: Found, b: Found | null): boolean => {
  if (!b) return true;
  if (a.distance !== b.distance) return a.distance < b.distance;
  for (let k = 0; k < a.at.length; k++) if (a.at[k] !== b.at[k]) return a.at[k] < b.at[k];
  return false;
};

/**
 * The others' places when the plant `i` takes the block `target`: the
 * fewest plants moved, then the shortest way (Manhattan, by the top left
 * cell, summed), then the first by where every plant stands (index order).
 * An exact search: the sets of plants to move by size, each packed by
 * branch and bound with an exact check of what still fits. Null when the bed
 * cannot hold them all.
 */
function arrange(
  a: AreaState,
  i: number,
  toCol: number,
  toRow: number,
  weeds: number,
): PlantMove[] | null {
  const kinds = a.plants.map(plantKind);
  const masks = a.plants.map((p, j) => blockMask(kinds[j], p.col, p.row));
  const target = blockMask(kinds[i], toCol, toRow);
  const forced: number[] = [];
  const optional: number[] = [];
  // A weeded plant stays where it is (owner, 2026-12-14): its cells and the
  // weeds' cells are taken for good.
  let fixed = weeds;
  for (let j = 0; j < a.plants.length; j++) {
    if (j === i) continue;
    if (masks[j] & weeds) {
      if (masks[j] & target) return null;
      fixed |= masks[j];
    } else (masks[j] & target ? forced : optional).push(j);
  }
  const places = {
    tree: blocks('tree', a.columns),
    bush: blocks('bush', a.columns),
    flower: blocks('flower', a.columns),
  };
  const at = a.plants.map((p) => p.col * GARDEN.rows + p.row);
  at[i] = toCol * GARDEN.rows + toRow;
  // Each plant's places, nearest first (then left to right, top to bottom), with their cells.
  const options = a.plants.map((p, j) =>
    places[kinds[j]]
      .map(([c, r]) => ({
        c,
        r,
        d: Math.abs(c - p.col) + Math.abs(r - p.row),
        m: blockMask(kinds[j], c, r),
      }))
      .sort((x, y) => x.d - y.d || x.c - y.c || x.r - y.r),
  );

  /** The best packing of `movers` around `taken`, or null. */
  function pack(movers: number[], taken: number): Found | null {
    const order = [...movers].sort((x, y) => KIND_ORDER[kinds[x]] - KIND_ORDER[kinds[y]] || x - y);
    const left = { tree: 0, bush: 0, flower: 0 };
    for (const j of order) left[kinds[j]]++;
    if (!canPack(taken, a.columns, left.tree, left.bush, left.flower)) return null;
    let best: Found | null = null;
    const placed = [...at];
    const step = (k: number, used: number, distance: number) => {
      if (best && distance > best.distance) return;
      if (k === order.length) {
        const found = { distance, at: [...placed] };
        if (better(found, best)) best = found;
        return;
      }
      const j = order[k];
      const kind = kinds[j];
      left[kind]--;
      for (const o of options[j]) {
        if (best && distance + o.d > best.distance) break;
        // A plant that may stay is counted as staying, never as moved back.
        if (o.d === 0 && !(masks[j] & target)) continue;
        const m = o.m;
        if (m & used) continue;
        if (!canPack(used | m, a.columns, left.tree, left.bush, left.flower)) continue;
        placed[j] = o.c * GARDEN.rows + o.r;
        step(k + 1, used | m, distance + o.d);
      }
      placed[j] = at[j];
      left[kind]++;
    };
    step(0, taken, 0);
    return best;
  }

  // Sets of plants to move by size (the fewest first); among one size the best packing.
  for (let size = 0; size <= optional.length; size++) {
    let best: Found | null = null;
    const pick: number[] = [];
    const choose = (from: number) => {
      if (pick.length === size) {
        let taken = target | fixed;
        for (const j of optional) if (!pick.includes(j)) taken |= masks[j];
        const found = pack([...forced, ...pick], taken);
        if (found && better(found, best)) best = found;
        return;
      }
      for (let k = from; k <= optional.length - (size - pick.length); k++) {
        pick.push(optional[k]);
        choose(k + 1);
        pick.pop();
      }
    };
    choose(0);
    if (best) {
      const moves: PlantMove[] = [{ index: i, col: toCol, row: toRow }];
      const placedAt = (best as Found).at;
      for (let j = 0; j < a.plants.length; j++) {
        if (j === i) continue;
        const col = Math.floor(placedAt[j] / GARDEN.rows);
        const row = placedAt[j] % GARDEN.rows;
        if (col !== a.plants[j].col || row !== a.plants[j].row) moves.push({ index: j, col, row });
      }
      return moves;
    }
  }
  return null;
}

/**
 * The plain swap: what grows in the target block (whole plants only) goes to
 * the plant's old block, keeping where it stands within it; when the two
 * blocks overlap (a tree one column over), what stands in the column it
 * steps onto goes to the column it leaves. Null when a plant crosses the
 * block's edge.
 */
function swap(a: AreaState, i: number, toCol: number, toRow: number): PlantMove[] | null {
  const p = a.plants[i];
  const { cols, rows } = FOOTPRINT[plantKind(p)];
  const inBlock = (c: number, r: number) =>
    c >= toCol && c < toCol + cols && r >= toRow && r < toRow + rows;
  const dc = toCol - p.col;
  const dr = toRow - p.row;
  const overlap = Math.abs(dc) < cols && Math.abs(dr) < rows;
  if (overlap && dc !== 0 && dr !== 0) return null;
  const shift = overlap
    ? { c: dc === 0 ? 0 : -Math.sign(dc) * cols, r: dr === 0 ? 0 : -Math.sign(dr) * rows }
    : { c: -dc, r: -dr };
  const moves: PlantMove[] = [{ index: i, col: toCol, row: toRow }];
  for (const [j, other] of a.plants.entries()) {
    if (j === i) continue;
    const cells = cellsOf(other);
    const inside = cells.filter(([c, r]) => inBlock(c, r)).length;
    if (inside === 0) continue;
    if (inside < cells.length) return null;
    moves.push({ index: j, col: other.col + shift.c, row: other.row + shift.r });
  }
  return moves;
}

/**
 * Moving a plant (free, "Garden v2"), the one rule for the browser, the API,
 * the rebuild and the dev account: the plant covering (col, row) goes to the
 * block of its own shape whose top left cell is (toCol, toRow) (a flower a
 * cell, a bush a column, a tree 2 × 2), inside the same area's columns,
 * whenever the bed can hold everything; nothing is ever pulled out.
 *
 * - A plain swap wins when there is one: what grows in the block (whole
 *   plants) goes to the plant's old block (`swap`). It moves only the plants
 *   that must move, so no arrangement moves fewer.
 * - Otherwise the plants in the way, and only if needed others, go to other
 *   cells (the ones it frees and empty ones): the fewest plants moved, then
 *   the shortest way in all, then a fixed order (`arrange`), so the
 *   browser, the API and the rebuild always agree.
 *
 * `moves` lists the plant first, then every other plant that moves (index
 * order). Refused where it stands (`here`), outside the bed (`outside`) or
 * when the others would not fit (`room`).
 */
export function moveTarget(
  state: GardenState,
  area: string,
  col: number,
  row: number,
  toCol: number,
  toRow: number,
): { ok: true; moves: PlantMove[] } | { ok: false; reason: MoveRefusal } {
  const a = state.areas[area];
  const i = a ? plantAt(a, col, row) : -1;
  if (!a || i < 0) return { ok: false, reason: 'none' };
  const p = a.plants[i];
  if (!Number.isInteger(toCol) || !Number.isInteger(toRow)) return { ok: false, reason: 'outside' };
  const { cols, rows } = FOOTPRINT[plantKind(p)];
  if (p.col === toCol && p.row === toRow) return { ok: false, reason: 'here' };
  if (toCol < 0 || toRow < 0 || toCol + cols > a.columns || toRow + rows > GARDEN.rows)
    return { ok: false, reason: 'outside' };
  // Weeds stay in their cells (owner, 2026-12-14): a weeded plant does not
  // move, no plant moves onto a weed, and a weeded plant never makes room.
  // The one blocking rule (`weeded`), for the plant and the place it would take.
  if (weeded(state, area, p) || weeded(state, area, { seed: p.seed, col: toCol, row: toRow }))
    return { ok: false, reason: 'weed' };
  let weeds = 0;
  for (const w of state.weeds) if (w.area === area) weeds |= bit(w.col, w.row);
  const plain = swap(a, i, toCol, toRow);
  const moves =
    plain && !plain.some((m) => weeds & blockMask(plantKind(a.plants[m.index]), m.col, m.row))
      ? plain
      : arranged(a, i, toCol, toRow, weeds);
  return moves ? { ok: true, moves } : { ok: false, reason: 'room' };
}

/** `arrange`'s last answer: the bed (its columns, each plant's seed and place) and the move as its key. */
let lastArranged: { key: string; moves: PlantMove[] | null } | null = null;

/**
 * `arrange`, remembering its last answer: a move's price and its apply ask
 * the same question in turn (`kinds/move-plant.ts`), and the search is the
 * slowest part of a results request. The answer depends only on what makes
 * the key; each caller gets its own copy.
 */
function arranged(
  a: AreaState,
  i: number,
  toCol: number,
  toRow: number,
  weeds: number,
): PlantMove[] | null {
  let key = `${a.columns}:${i}:${toCol}:${toRow}:${weeds}`;
  for (const p of a.plants) key += `|${p.seed}:${p.col}:${p.row}`;
  if (lastArranged?.key !== key) lastArranged = { key, moves: arrange(a, i, toCol, toRow, weeds) };
  return lastArranged.moves && lastArranged.moves.map((m) => ({ ...m }));
}

/** Moves the plant covering a cell to the block at (toCol, toRow), the others as `moveTarget` says; free. */
export function movePlant(
  state: GardenState,
  area: string,
  col: number,
  row: number,
  toCol: number,
  toRow: number,
): GardenState {
  const done = moveTarget(state, area, col, row, toCol, toRow);
  if (!done.ok) return state;
  const next = clone(state);
  for (const m of done.moves) {
    const p = next.areas[area].plants[m.index];
    p.col = m.col;
    p.row = m.row;
  }
  return next;
}

export const canMove = (
  state: GardenState,
  area: string,
  col: number,
  row: number,
  toCol: number,
  toRow: number,
): boolean => moveTarget(state, area, col, row, toCol, toRow).ok;

/**
 * Where the plant covering (col, row) goes when the child taps (tapCol,
 * tapRow) while moving it: the first block of its shape covering the tapped
 * cell it can move to (as `placeAt` looks: right and down first) with its
 * moves, or the reason none can.
 */
export function moveTargetAt(
  state: GardenState,
  area: string,
  col: number,
  row: number,
  tapCol: number,
  tapRow: number,
): { ok: true; col: number; row: number; moves: PlantMove[] } | { ok: false; reason: MoveRefusal } {
  const a = state.areas[area];
  const i = a ? plantAt(a, col, row) : -1;
  if (!a || i < 0) return { ok: false, reason: 'none' };
  const { cols, rows } = FOOTPRINT[plantKind(a.plants[i])];
  let reason: MoveRefusal | null = null;
  const rank: Record<MoveRefusal, number> = { none: 0, outside: 1, room: 2, weed: 3, here: 4 };
  for (let dc = 0; dc < cols; dc++)
    for (let dr = 0; dr < rows; dr++) {
      const done = moveTarget(state, area, col, row, tapCol - dc, tapRow - dr);
      if (done.ok) return { ok: true, col: tapCol - dc, row: tapRow - dr, moves: done.moves };
      // The most telling reason: "already here" over "no room" over "does not fit".
      if (reason === null || rank[done.reason] > rank[reason]) reason = done.reason;
    }
  return { ok: false, reason: reason ?? 'outside' };
}

/**
 * Every block the plant covering (col, row) can move to, with its moves
 * (left to right, top to bottom): the cells to light up while moving it.
 */
export function moveSpots(
  state: GardenState,
  area: string,
  col: number,
  row: number,
): { col: number; row: number; moves: PlantMove[] }[] {
  const a = state.areas[area];
  const i = a ? plantAt(a, col, row) : -1;
  if (!a || i < 0) return [];
  const out: { col: number; row: number; moves: PlantMove[] }[] = [];
  for (const [c, r] of blocks(plantKind(a.plants[i]), a.columns)) {
    const done = moveTarget(state, area, col, row, c, r);
    if (done.ok) out.push({ col: c, row: r, moves: done.moves });
  }
  return out;
}

// ---------------------------------------------------------------- storage

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isCount = (v: unknown): v is number =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;

function parsePlant(raw: unknown): Plant | null {
  if (!isRecord(raw) || typeof raw.seed !== 'string') return null;
  const seed = getSeed(raw.seed);
  if (!seed || !isCount(raw.col) || !isCount(raw.row)) return null;
  return {
    seed: raw.seed,
    col: raw.col,
    row: raw.row,
    growth: isCount(raw.growth) ? Math.min(raw.growth, fullGrowth(seed)) : 0,
    produce:
      seed.kind !== 'flower' && isCount(raw.produce) ? Math.min(raw.produce, GARDEN.maxFruit) : 0,
    cared: raw.cared === true,
  };
}

/** An area's plants that are its own seeds and fit its bed, in order (a later overlap dropped). */
function parseArea(id: AreaId, raw: unknown): AreaState | null {
  if (!isRecord(raw) || !isCount(raw.columns)) return null;
  const columns = Math.min(GARDEN.maxColumns, Math.max(GARDEN.startColumns, raw.columns));
  const area: AreaState = { columns, plants: [] };
  // The cells taken so far: a plant fits (as `fits` says) inside the bed on free cells only.
  let taken = 0;
  for (const raw2 of Array.isArray(raw.plants) ? raw.plants : []) {
    const p = parsePlant(raw2);
    const seed = p && getSeed(p.seed)!;
    if (!p || !seed || seed.area !== id) continue;
    const { cols, rows } = FOOTPRINT[seed.kind];
    if (p.col + cols > columns || p.row + rows > GARDEN.rows) continue;
    const cells = blockMask(seed.kind, p.col, p.row);
    if (cells & taken) continue;
    taken |= cells;
    area.plants.push(p);
  }
  return area;
}

/** A stored garden parsed strictly (what the data does not know or what does not fit is dropped); never throws. */
export function normalizeGarden(raw: unknown): GardenState {
  const state = emptyGarden();
  if (!isRecord(raw) || raw.version !== 2) return state;
  if (isRecord(raw.areas))
    for (const id of AREA_IDS) {
      const parsed = parseArea(id, raw.areas[id]);
      if (parsed) state.areas[id] = parsed;
    }
  if (isCount(raw.water)) state.water = Math.min(raw.water, GARDEN.canSize);
  if (isCount(raw.games)) state.games = raw.games;
  if (Array.isArray(raw.weeds))
    for (const w of raw.weeds) {
      if (state.weeds.length >= GARDEN.maxWeeds) break;
      if (
        !isRecord(w) ||
        typeof w.area !== 'string' ||
        !isCount(w.col) ||
        !isCount(w.row) ||
        !isCount(w.at)
      )
        continue;
      const a = state.areas[w.area];
      if (!a || w.col >= a.columns || w.row >= GARDEN.rows) continue;
      if (weedAt(state, w.area, w.col, w.row) >= 0) continue;
      state.weeds.push({ area: w.area, col: w.col, row: w.row, at: w.at });
    }
  if (isRecord(raw.basket))
    for (const [id, n] of Object.entries(raw.basket))
      if (isProduce(id) && isCount(n) && n > 0) state.basket[id] = Math.min(n, GARDEN.basketMax);
  return state;
}

export type { AreaId, ProduceId };
