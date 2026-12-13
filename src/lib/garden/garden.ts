/**
 * The garden (accounts plan, F6 decisions, "Garden: practice as care"), one
 * per grade, kept in the wallet (`src/lib/economy/yard.ts`): plots with
 * plants, the watering can, weeds and the fruit basket. Pure functions over
 * `GardenState`: every operation returns a new state, never throws, and
 * nothing here reads the clock. The API, the browser and `user:rebuild` run
 * them alike, driven by the games of the ledger (`yard.ts`). Relative
 * imports only.
 *
 * - Plants grow in half steps: a full can (a watering) is one step, every
 *   game the child plays elsewhere half a step ("rain"). A flower is grown
 *   after 1 step, a bush 2, a tree 4. Nothing wilts, dies or shrinks.
 * - Every 4th game a weed comes up (at most 3); which known item it asks
 *   about is chosen when it is shown (`weedCandidates`). A right answer
 *   pulls it, a wrong one leaves it. Weeds never harm a plant.
 * - A grown fruit plant bears fruit every 5th game (at most 3 waiting); a
 *   tree watered since its last harvest gives one fruit more.
 */
import { GARDEN } from '../economy/numbers.js';
import { areaOf, FRUITS, getSeed, type AreaId, type FruitId, type Seed } from './seeds.js';

export interface Plant {
  seed: string;
  /** Half steps grown (0 a seed in the ground; `2 × waterings to grow` fully grown). */
  growth: number;
  /** Fruit waiting to be picked (a fruit plant, grown). */
  fruit: number;
  /** Watered since the last harvest: a tree gives one fruit more. */
  cared: boolean;
}

export interface GardenState {
  version: 1;
  area: AreaId;
  /** One entry per plot, empty or a plant; never shorter than once opened. */
  plots: (Plant | null)[];
  /** Drops in the can (0 to `canSize` − 1: a full can waters at once). */
  water: number;
  /** Games counted as rain (weeds and fruit follow this count). */
  games: number;
  /** Weeds up (0 to `maxWeeds`). */
  weeds: number;
  /** Fruit picked, for the owl. */
  basket: Partial<Record<FruitId, number>>;
}

export type Stage = 'seed' | 'sprout' | 'young' | 'grown';

export function emptyGarden(grade: string): GardenState {
  return {
    version: 1,
    area: areaOf(grade),
    plots: Array.from({ length: GARDEN.startPlots }, () => null),
    water: 0,
    games: 0,
    weeds: 0,
    basket: {},
  };
}

/**
 * Plots open with `stickers` album stickers reached (the account's): 6, then 6
 * more per 10 stickers (about an album page), at most 24. Counted from
 * progress.json alone, so the API checks a seed's plot without the content.
 */
export const plotCount = (stickers: number): number =>
  Math.min(
    GARDEN.maxPlots,
    GARDEN.startPlots +
      GARDEN.plotsPerStep * Math.floor(Math.max(0, stickers) / GARDEN.stickersPerStep),
  );

/** Half steps a plant of this seed needs to be grown. */
export const fullGrowth = (seed: Pick<Seed, 'kind'>): number =>
  2 * GARDEN.wateringsToGrow[seed.kind];

export function stage(plant: Plant): Stage {
  const seed = getSeed(plant.seed);
  if (!seed || plant.growth <= 0) return 'seed';
  const full = fullGrowth(seed);
  if (plant.growth >= full) return 'grown';
  return plant.growth * 2 <= full ? 'sprout' : 'young';
}

/** Waterings still needed (rain counts half), 0 when grown. */
export function wateringsLeft(plant: Plant): number {
  const seed = getSeed(plant.seed);
  return seed ? Math.max(0, fullGrowth(seed) - plant.growth) / 2 : 0;
}

const clone = (s: GardenState): GardenState => ({
  ...s,
  plots: s.plots.map((p) => (p ? { ...p } : null)),
  basket: { ...s.basket },
});

/** Every plant `half` half steps on, never past grown. */
function grow(state: GardenState, half: number): void {
  for (const plant of state.plots) {
    const seed = plant && getSeed(plant.seed);
    if (plant && seed) plant.growth = Math.min(fullGrowth(seed), plant.growth + half);
  }
}

/** The plots at least `count` long (new plots empty, at most `maxPlots`); never shorter. */
export function withPlots(state: GardenState, count: number): GardenState {
  const want = Math.min(GARDEN.maxPlots, count);
  if (state.plots.length >= want) return state;
  const next = clone(state);
  while (next.plots.length < want) next.plots.push(null);
  return next;
}

/**
 * One game played elsewhere: rain grows every plant half a step; every 4th
 * game a weed comes up (at most 3), every 5th a fruit on every grown fruit
 * plant (at most 3 waiting).
 */
export function rain(state: GardenState): GardenState {
  const next = clone(state);
  next.games++;
  grow(next, 1);
  if (next.games % GARDEN.weedEvery === 0 && next.weeds < GARDEN.maxWeeds) next.weeds++;
  if (next.games % GARDEN.fruitEvery === 0)
    for (const plant of next.plots) {
      const seed = plant && getSeed(plant.seed);
      if (plant && seed?.fruit && stage(plant) === 'grown' && plant.fruit < GARDEN.maxFruit)
        plant.fruit++;
    }
  return next;
}

/** Fruit waiting on the plants (the "dozrálo ovoce" line). */
export const fruitWaiting = (state: GardenState): number =>
  state.plots.reduce((n, p) => n + (p ? harvestYield(p) : 0), 0);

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
  if (waterings > 0)
    for (const plant of next.plots) if (plant && getSeed(plant.seed)) plant.cared = true;
  return { state: next, waterings };
}

/** A weed's question answered right: one weed fewer. */
export function pullWeed(state: GardenState): GardenState {
  return state.weeds > 0 ? { ...clone(state), weeds: state.weeds - 1 } : state;
}

/** What picking a plant's fruit gives: its fruit, one more for a cared-for tree. */
export function harvestYield(plant: Plant): number {
  const seed = getSeed(plant.seed);
  if (!seed?.fruit || plant.fruit <= 0) return 0;
  return plant.fruit + (seed.kind === 'tree' && plant.cared ? 1 : 0);
}

/** Picks a plant's fruit into the basket (free). */
export function harvest(state: GardenState, plot: number): GardenState {
  const plant = state.plots[plot];
  const seed = plant && getSeed(plant.seed);
  const picked = plant ? harvestYield(plant) : 0;
  if (!plant || !seed?.fruit || picked === 0) return state;
  const next = clone(state);
  next.basket[seed.fruit] = (next.basket[seed.fruit] ?? 0) + picked;
  next.plots[plot] = { ...plant, fruit: 0, cared: false };
  return next;
}

/** Gives one fruit from the basket to the owl (free). */
export function giveFruit(state: GardenState, fruit: FruitId): GardenState {
  if (!state.basket[fruit]) return state;
  const next = clone(state);
  next.basket[fruit] = next.basket[fruit]! - 1;
  if (next.basket[fruit] === 0) delete next.basket[fruit];
  return next;
}

export const isFree = (state: GardenState, plot: number): boolean =>
  Number.isInteger(plot) && plot >= 0 && plot < state.plots.length && state.plots[plot] === null;

/** A seed in an empty plot (paying is the purchase's, `kinds/seed.ts`). */
export function plant(state: GardenState, plot: number, seedId: string): GardenState {
  if (!getSeed(seedId) || !isFree(state, plot)) return state;
  const next = clone(state);
  next.plots[plot] = { seed: seedId, growth: 0, fruit: 0, cared: false };
  return next;
}

/** Pulls a plant out (the child's choice, after a confirm): the seed is gone. */
export function removePlant(state: GardenState, plot: number): GardenState {
  if (!state.plots[plot]) return state;
  const next = clone(state);
  next.plots[plot] = null;
  return next;
}

/** Moves a plant to another plot (free); onto a planted plot the two swap. */
export function movePlant(state: GardenState, from: number, to: number): GardenState {
  if (!canMove(state, from, to)) return state;
  const next = clone(state);
  [next.plots[from], next.plots[to]] = [next.plots[to], next.plots[from]];
  return next;
}

export const canMove = (state: GardenState, from: number, to: number): boolean =>
  !!state.plots[from] && Number.isInteger(to) && to >= 0 && to < state.plots.length && to !== from;

// ---------------------------------------------------------------- storage

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isCount = (v: unknown): v is number =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;

function parsePlant(raw: unknown): Plant | null {
  if (!isRecord(raw) || typeof raw.seed !== 'string') return null;
  const seed = getSeed(raw.seed);
  if (!seed) return null;
  return {
    seed: seed.id,
    growth: isCount(raw.growth) ? Math.min(raw.growth, fullGrowth(seed)) : 0,
    fruit: seed.fruit && isCount(raw.fruit) ? Math.min(raw.fruit, GARDEN.maxFruit) : 0,
    cared: raw.cared === true,
  };
}

/**
 * A stored garden made valid (version 1): unknown seeds dropped, counts
 * clamped. Anything unreadable gives the empty garden of the grade; never
 * throws.
 */
export function normalizeGarden(raw: unknown, grade: string): GardenState {
  const state = emptyGarden(grade);
  if (!isRecord(raw) || raw.version !== 1) return state;
  if (Array.isArray(raw.plots)) {
    const plots = raw.plots.slice(0, GARDEN.maxPlots).map(parsePlant);
    while (plots.length < GARDEN.startPlots) plots.push(null);
    state.plots = plots;
  }
  if (isCount(raw.water)) state.water = Math.min(raw.water, GARDEN.canSize - 1);
  if (isCount(raw.games)) state.games = raw.games;
  if (isCount(raw.weeds)) state.weeds = Math.min(raw.weeds, GARDEN.maxWeeds);
  if (isRecord(raw.basket))
    for (const [id, n] of Object.entries(raw.basket))
      if (Object.hasOwn(FRUITS, id) && isCount(n) && n > 0) state.basket[id as FruitId] = n;
  return state;
}
