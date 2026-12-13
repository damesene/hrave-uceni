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
 * - The first area opens free with the first game of its grade
 *   (`openFirstArea`); further areas and columns are bought (`kinds/area.ts`,
 *   `kinds/column.ts`).
 * - Plants grow in half steps: a full can (a watering) is one step, every
 *   game the child plays elsewhere half a step ("sunshine"), in every area. A
 *   flower is grown after 1 step, a bush 2, a tree 4. Nothing wilts, dies or
 *   shrinks.
 * - Every 4th game a weed comes up (at most 3); which known item it asks
 *   about is chosen when it is shown (`weedCandidates`).
 * - A grown plant with produce bears it every 5th game (at most 3 waiting);
 *   a tree watered since its last harvest gives one more. Picked produce goes
 *   to the basket (at most 10 of a kind, never spoils).
 * - Never take away (`normalizeGarden`): a stored garden is adapted to the
 *   current data without losing a plant, a column or an area.
 */
import { GARDEN } from '../economy/numbers.js';
import {
  AREA_IDS,
  areaOfGrade,
  FOOTPRINT,
  getSeed,
  isAreaId,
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
  /** Half steps grown (0 a seed in the ground; `2 × waterings to grow` fully grown). */
  growth: number;
  /** Produce waiting to be picked (a plant with produce, grown). */
  produce: number;
  /** Watered since the last harvest: a tree gives one more. */
  cared: boolean;
}

export interface AreaState {
  /** Columns open (2 cells each); never fewer than once opened. */
  columns: number;
  plants: Plant[];
}

export interface GardenState {
  version: 2;
  /** The areas open, by area id (an id no longer in the data is kept as it is). */
  areas: Record<string, AreaState>;
  /** Drops in the can (0 to `canSize` − 1: a full can waters at once). */
  water: number;
  /** Games counted as sunshine (weeds and produce follow this count). */
  games: number;
  /** Weeds up (0 to `maxWeeds`). */
  weeds: number;
  /** Produce picked, by produce id. */
  basket: Record<string, number>;
}

export type Stage = 'seed' | 'sprout' | 'young' | 'grown';

export function emptyGarden(): GardenState {
  return { version: 2, areas: {}, water: 0, games: 0, weeds: 0, basket: {} };
}

/** A plant's kind; a seed no longer in the data counts as a flower (one cell). */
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

/** The areas open, in data order (ids the data no longer has last). */
export function openAreas(state: GardenState): string[] {
  const known = AREA_IDS.filter((id) => state.areas[id]);
  return [...known, ...Object.keys(state.areas).filter((id) => !isAreaId(id))];
}

export const hasArea = (state: GardenState, area: string): boolean =>
  Object.hasOwn(state.areas, area);

/** Half steps a plant of this seed needs to be grown. */
export const fullGrowth = (seed: Pick<Seed, 'kind'>): number =>
  2 * GARDEN.wateringsToGrow[seed.kind];

export function stage(plant: Pick<Plant, 'seed' | 'growth'>): Stage {
  const full = fullGrowth({ kind: plantKind(plant) });
  if (plant.growth <= 0) return 'seed';
  if (plant.growth >= full) return 'grown';
  return plant.growth * 2 <= full ? 'sprout' : 'young';
}

/** Waterings still needed (sunshine counts half), 0 when grown. */
export const wateringsLeft = (plant: Pick<Plant, 'seed' | 'growth'>): number =>
  Math.max(0, fullGrowth({ kind: plantKind(plant) }) - plant.growth) / 2;

const cloneArea = (a: AreaState): AreaState => ({
  columns: a.columns,
  plants: a.plants.map((p) => ({ ...p })),
});
const clone = (s: GardenState): GardenState => ({
  ...s,
  areas: Object.fromEntries(Object.entries(s.areas).map(([id, a]) => [id, cloneArea(a)])),
  basket: { ...s.basket },
});

const allPlants = (s: GardenState): Plant[] => Object.values(s.areas).flatMap((a) => a.plants);

/** Every plant `half` half steps on, never past grown. */
function grow(state: GardenState, half: number): void {
  for (const plant of allPlants(state)) {
    const full = fullGrowth({ kind: plantKind(plant) });
    if (plant.growth < full) plant.growth = Math.min(full, plant.growth + half);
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
 * A game of `grade` in a garden with no area yet: the grade's area opens
 * free (the first area, owner: "of the first grade the child plays").
 */
export function openFirstArea(state: GardenState, grade: string): GardenState {
  if (Object.keys(state.areas).length > 0) return state;
  const area = areaOfGrade(grade);
  return area ? openArea(state, area) : state;
}

/** One column more in an open area, at most `maxColumns`. */
export function addColumn(state: GardenState, area: string): GardenState {
  const a = state.areas[area];
  if (!a || a.columns >= GARDEN.maxColumns) return state;
  const next = clone(state);
  next.areas[area].columns++;
  return next;
}

/**
 * One game played elsewhere: the sun shines and every plant grows half a step; every 4th
 * game a weed comes up (at most 3), every 5th produce on every grown plant
 * that bears it (at most 3 waiting).
 */
export function sunshine(state: GardenState): GardenState {
  const next = clone(state);
  next.games++;
  grow(next, 1);
  if (next.games % GARDEN.weedEvery === 0 && next.weeds < GARDEN.maxWeeds) next.weeds++;
  if (next.games % GARDEN.fruitEvery === 0)
    for (const plant of allPlants(next)) {
      const seed = getSeed(plant.seed);
      if (seed?.produce && stage(plant) === 'grown' && plant.produce < GARDEN.maxFruit)
        plant.produce++;
    }
  return next;
}

/** What picking a plant gives: its produce, one more for a cared-for tree. */
export function harvestYield(plant: Plant): number {
  const seed = getSeed(plant.seed);
  if (!seed?.produce || plant.produce <= 0) return 0;
  return plant.produce + (seed.kind === 'tree' && plant.cared ? 1 : 0);
}

/** Produce waiting on the plants (the "dozrálo ovoce" line). */
export const fruitWaiting = (state: GardenState): number =>
  allPlants(state).reduce((n, p) => n + harvestYield(p), 0);

/**
 * Water from a watering round: a drop per question answered, right or wrong.
 * Each full can grows every plant one step and marks it cared for.
 */
export function water(
  state: GardenState,
  drops: number,
): { state: GardenState; waterings: number } {
  const next = clone(state);
  const total = next.water + Math.max(0, Math.floor(drops));
  const waterings = Math.floor(total / GARDEN.canSize);
  next.water = total % GARDEN.canSize;
  for (let i = 0; i < waterings; i++) grow(next, 2);
  if (waterings > 0) for (const plant of allPlants(next)) plant.cared = true;
  return { state: next, waterings };
}

/** One step for every plant (the dev panel's "🌱 Vyrůst" waters a full can through the API). */
export const growStep = (state: GardenState): GardenState => {
  const next = clone(state);
  grow(next, 2);
  return next;
};

/** A weed's question answered right: one weed fewer. */
export function pullWeed(state: GardenState): GardenState {
  return state.weeds > 0 ? { ...clone(state), weeds: state.weeds - 1 } : state;
}

/** Room in the basket for a produce (at most `basketMax` of a kind). */
export const basketRoom = (state: GardenState, produce: string): number =>
  Math.max(0, GARDEN.basketMax - (state.basket[produce] ?? 0));

/**
 * Picks the plant covering a cell into the basket (free): as much as there is
 * room for; what does not fit stays on the plant.
 */
export function harvest(state: GardenState, area: string, col: number, row: number): GardenState {
  const a = state.areas[area];
  const i = a ? plantAt(a, col, row) : -1;
  if (i < 0) return state;
  const plant = a.plants[i];
  const seed = getSeed(plant.seed);
  const ripe = harvestYield(plant);
  const picked = seed?.produce ? Math.min(ripe, basketRoom(state, seed.produce)) : 0;
  if (!seed?.produce || picked === 0) return state;
  const next = clone(state);
  next.basket[seed.produce] = (next.basket[seed.produce] ?? 0) + picked;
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

/** Whether `seed` fits with its top left cell at (col, row) of an open area (`ignore`: a plant being moved). */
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
 * to the right, else to the left), or null when it does not fit there.
 */
export function placeAt(
  state: GardenState,
  area: string,
  seedId: string,
  col: number,
  row: number,
  /** A plant being moved: its own cells count as free. */
  ignore = -1,
): { col: number; row: number } | null {
  const seed = getSeed(seedId);
  if (!seed) return null;
  const { cols, rows } = FOOTPRINT[seed.kind];
  for (let dc = 0; dc < cols; dc++)
    for (let dr = 0; dr < rows; dr++) {
      const c = col - dc;
      const r = row - dr;
      if (fits(state, area, seedId, c, r, ignore)) return { col: c, row: r };
    }
  return null;
}

/** Whether a seed fits anywhere in the area. */
export function fitsAnywhere(state: GardenState, area: string, seedId: string): boolean {
  const a = state.areas[area];
  if (!a) return false;
  for (let c = 0; c < a.columns; c++)
    for (let r = 0; r < GARDEN.rows; r++) if (fits(state, area, seedId, c, r)) return true;
  return false;
}

/** A seed planted with its top left cell at (col, row) (paying is the purchase's, `kinds/seed.ts`). */
export function plant(
  state: GardenState,
  area: string,
  seedId: string,
  col: number,
  row: number,
): GardenState {
  if (!fits(state, area, seedId, col, row)) return state;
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
export type MoveRefusal = 'none' | 'here' | 'outside' | 'split';

/** The short reason shown on a place a plant cannot move to. */
export const MOVE_TEXT: Readonly<Record<Exclude<MoveRefusal, 'none'>, string>> = {
  here: 'Tady už roste.',
  outside: 'Sem se nevejde.',
  split: 'Rozdělila by jinou rostlinku.',
};

/** One plant's move: its index in the area and its new top left cell. */
export interface PlantMove {
  index: number;
  col: number;
  row: number;
}

/**
 * Moving a plant (free, "Garden v2"), the one rule for the browser, the API,
 * the rebuild and the dev account: the plant covering (col, row) goes to the
 * block of its own shape whose top left cell is (toCol, toRow) (a flower a
 * cell, a bush a column, a tree 2 × 2), inside the same area's columns; what
 * grows in that block swaps into the plant's old block, keeping where it
 * stands within it (the same shape, so it always fits). Refused when a plant
 * crosses the block's edge (a flower onto one cell of a bush, a tree's 2 × 2
 * over half of another tree). When the two blocks overlap (a tree one column
 * over), what stands in the column it steps onto goes to the column it leaves.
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
  if (!getSeed(p.seed)) return { ok: false, reason: 'none' };
  if (!Number.isInteger(toCol) || !Number.isInteger(toRow)) return { ok: false, reason: 'outside' };
  const { cols, rows } = FOOTPRINT[plantKind(p)];
  if (p.col === toCol && p.row === toRow) return { ok: false, reason: 'here' };
  if (toCol < 0 || toRow < 0 || toCol + cols > a.columns || toRow + rows > GARDEN.rows)
    return { ok: false, reason: 'outside' };
  const inBlock = (c: number, r: number, bc: number, br: number) =>
    c >= bc && c < bc + cols && r >= br && r < br + rows;
  const dc = toCol - p.col;
  const dr = toRow - p.row;
  const overlap = Math.abs(dc) < cols && Math.abs(dr) < rows;
  // Overlapping one way only (a tree one column over); both ways has no clean swap.
  if (overlap && dc !== 0 && dr !== 0) return { ok: false, reason: 'split' };
  // Where what stands in the target block goes: the old block, or the strip left free.
  const shift = overlap
    ? { c: dc === 0 ? 0 : -Math.sign(dc) * cols, r: dr === 0 ? 0 : -Math.sign(dr) * rows }
    : { c: -dc, r: -dr };
  const moves: PlantMove[] = [{ index: i, col: toCol, row: toRow }];
  for (const [j, other] of a.plants.entries()) {
    if (j === i) continue;
    const cells = cellsOf(other);
    const inside = cells.filter(([c, r]) => inBlock(c, r, toCol, toRow)).length;
    if (inside === 0) continue;
    if (inside < cells.length) return { ok: false, reason: 'split' };
    moves.push({ index: j, col: other.col + shift.c, row: other.row + shift.r });
  }
  return { ok: true, moves };
}

/** Moves (or swaps) the plant covering a cell to the block at (toCol, toRow) (`moveTarget`); free. */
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
 * cell it can move to (as `placeAt` looks: right and down first), or the
 * reason none can.
 */
export function moveTargetAt(
  state: GardenState,
  area: string,
  col: number,
  row: number,
  tapCol: number,
  tapRow: number,
): { ok: true; col: number; row: number } | { ok: false; reason: MoveRefusal } {
  const a = state.areas[area];
  const i = a ? plantAt(a, col, row) : -1;
  if (!a || i < 0) return { ok: false, reason: 'none' };
  const { cols, rows } = FOOTPRINT[plantKind(a.plants[i])];
  let reason: MoveRefusal | null = null;
  for (let dc = 0; dc < cols; dc++)
    for (let dr = 0; dr < rows; dr++) {
      const done = moveTarget(state, area, col, row, tapCol - dc, tapRow - dr);
      if (done.ok) return { ok: true, col: tapCol - dc, row: tapRow - dr };
      // The most telling reason: a split or "already here" over "does not fit".
      if (reason === null || reason === 'outside') reason = done.reason;
    }
  return { ok: false, reason: reason ?? 'outside' };
}

// ---------------------------------------------------------------- storage

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isCount = (v: unknown): v is number =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
const ID = /^[a-z0-9-]{1,40}$/;
/** A bound on what is read back, against a broken or hostile file (far past any real garden). */
const SANE = { columns: 64, plants: 256, count: 1_000_000 };

function parsePlant(raw: unknown): Plant | null {
  if (!isRecord(raw) || typeof raw.seed !== 'string' || !ID.test(raw.seed)) return null;
  const col = isCount(raw.col) && raw.col < SANE.columns ? raw.col : 0;
  const row = isCount(raw.row) && raw.row < SANE.columns ? raw.row : 0;
  const seed = getSeed(raw.seed);
  const full = fullGrowth({ kind: plantKind({ seed: raw.seed }) });
  return {
    seed: raw.seed,
    col,
    row,
    growth: isCount(raw.growth) ? Math.min(raw.growth, full) : 0,
    produce: seed?.produce && isCount(raw.produce) ? Math.min(raw.produce, GARDEN.maxFruit) : 0,
    cared: raw.cared === true,
  };
}

/** The columns an area's plants need (a plant past a column count is never cut off). */
const columnsNeeded = (plants: readonly Plant[]): number =>
  Math.max(0, ...plants.flatMap((p) => cellsOf(p).map(([c]) => c + 1)));

function parseArea(raw: unknown): AreaState | null {
  if (!isRecord(raw)) return null;
  const plants = Array.isArray(raw.plants)
    ? raw.plants
        .slice(0, SANE.plants)
        .map(parsePlant)
        .filter((p): p is Plant => p !== null)
    : [];
  const stored = isCount(raw.columns) ? Math.min(raw.columns, SANE.columns) : 0;
  return { columns: Math.max(GARDEN.startColumns, stored, columnsNeeded(plants)), plants };
}

/** The first free place for a plant moved over from the first garden (columns added as needed). */
function placeLegacy(area: AreaState, plant: Omit<Plant, 'col' | 'row'>): void {
  const probe: GardenState = { ...emptyGarden(), areas: { a: area } };
  for (;;) {
    for (let c = 0; c < area.columns; c++)
      for (let r = 0; r < GARDEN.rows; r++)
        if (getSeed(plant.seed) && fits(probe, 'a', plant.seed, c, r)) {
          area.plants.push({ ...plant, col: c, row: r });
          return;
        }
    area.columns++;
    if (area.columns > SANE.columns) return;
  }
}

/**
 * The first garden (F6b, version 1: a garden per grade, `gardens` by grade
 * id, plots in a row) moved over: each grade's plants into its grade's area
 * in plot order, columns added as they need; the baskets put together;
 * water, games and weeds the largest. Nothing is lost.
 */
export function fromFirstGardens(raw: unknown): GardenState {
  const state = emptyGarden();
  if (!isRecord(raw)) return state;
  for (const [grade, old] of Object.entries(raw)) {
    if (!isRecord(old) || old.version !== 1) continue;
    const id = areaOfGrade(grade) ?? AREA_IDS[0];
    const area = (state.areas[id] ??= { columns: GARDEN.startColumns, plants: [] });
    for (const p of Array.isArray(old.plots) ? old.plots.slice(0, SANE.plants) : []) {
      if (!isRecord(p) || typeof p.seed !== 'string' || !getSeed(p.seed)) continue;
      const parsed = parsePlant({ ...p, produce: p.fruit, col: 0, row: 0 })!;
      placeLegacy(area, parsed);
    }
    if (isCount(old.water))
      state.water = Math.max(state.water, Math.min(old.water, GARDEN.canSize - 1));
    if (isCount(old.games)) state.games = Math.max(state.games, Math.min(old.games, SANE.count));
    if (isCount(old.weeds))
      state.weeds = Math.max(state.weeds, Math.min(old.weeds, GARDEN.maxWeeds));
    if (isRecord(old.basket))
      for (const [p, n] of Object.entries(old.basket))
        if (isProduce(p) && isCount(n) && n > 0)
          state.basket[p] = Math.min(SANE.count, (state.basket[p] ?? 0) + n);
  }
  return state;
}

/**
 * A stored garden adapted to the current data (version 2), never losing
 * anything the child has: a plant whose seed is no longer sold or known
 * stays where it is (drawn as a plain plant when unknown), an area no longer
 * listed stays, columns never shrink below what was opened or what the
 * plants need, the basket keeps what is in it even past today's limit.
 * Only what cannot be read is dropped (a broken entry). Never throws.
 */
export function normalizeGarden(raw: unknown): GardenState {
  const state = emptyGarden();
  if (!isRecord(raw) || raw.version !== 2) return state;
  if (isRecord(raw.areas))
    for (const [id, area] of Object.entries(raw.areas)) {
      const parsed = ID.test(id) ? parseArea(area) : null;
      if (parsed) state.areas[id] = parsed;
    }
  if (isCount(raw.water)) state.water = Math.min(raw.water, GARDEN.canSize - 1);
  if (isCount(raw.games)) state.games = Math.min(raw.games, SANE.count);
  if (isCount(raw.weeds)) state.weeds = Math.min(raw.weeds, GARDEN.maxWeeds);
  if (isRecord(raw.basket))
    for (const [id, n] of Object.entries(raw.basket))
      if (ID.test(id) && isCount(n) && n > 0) state.basket[id] = Math.min(n, SANE.count);
  return state;
}

export type { AreaId, ProduceId };
