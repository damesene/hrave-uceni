/**
 * The garden (accounts plan, F6 decisions, "Garden: practice as care"), one
 * per grade: plots with plants, the watering can, weeds and the fruit basket.
 * Pure functions over `GardenState`: every operation returns a new state,
 * never throws, and nothing here reads the clock or the network. Relative
 * imports only (the API may run it once F6a's purchase registry takes it).
 *
 * - Plants grow in half steps: a full can (a watering) is one step, every
 *   game the child plays elsewhere half a step ("rain"). A flower is grown
 *   after 1 step, a bush 2, a tree 4. Nothing wilts, dies or shrinks.
 * - About every 4th game a weed appears (at most 3): one question on a known
 *   item due again; a right answer pulls it, a wrong one leaves it. Weeds
 *   never harm a plant.
 * - A grown fruit plant bears fruit about every 5th game (at most 3 waiting);
 *   a tree watered since its last harvest gives one fruit more.
 */
import type { ItemKey } from '../progress/items.js';
import { freshGames, isCount, isRecord, parseSeen, withSeen, type GameTick } from './games.js';
import {
  areaOf,
  CAN_SIZE,
  FRUIT_EVERY,
  FRUITS,
  getSeed,
  MAX_FRUIT,
  MAX_PLOTS,
  MAX_WEEDS,
  PLOTS_PER_PAGE,
  START_PLOTS,
  WATERINGS_TO_GROW,
  WEED_EVERY,
  type AreaId,
  type FruitId,
  type Seed,
} from './seeds.js';

export interface Plant {
  seed: string;
  /** Half steps grown (0 a seed in the ground; `2 × waterings to grow` fully grown). */
  growth: number;
  /** Fruit waiting to be picked (a fruit plant, grown). */
  fruit: number;
  /** Watered since the last harvest: a tree gives one fruit more. */
  cared: boolean;
}

export interface Weed {
  /** `w1`, `w2`, ... (never reused in a garden). */
  id: string;
  /** The known item the weed asks about. */
  item: ItemKey;
}

export interface GardenState {
  version: 1;
  area: AreaId;
  /** One entry per plot, empty or a plant; never shorter than once opened. */
  plots: (Plant | null)[];
  /** Drops in the can (0 to CAN_SIZE − 1: a full can waters at once). */
  water: number;
  /** Games counted (rain, weeds and fruit follow this count). */
  games: number;
  /** Game ids already counted, null before the first sync. */
  seen: string[] | null;
  weeds: Weed[];
  /** The next weed's number. */
  nextWeed: number;
  /** Fruit picked, for the owl. */
  basket: Partial<Record<FruitId, number>>;
}

export type Stage = 'seed' | 'sprout' | 'young' | 'grown';

export function emptyGarden(grade: string): GardenState {
  return {
    version: 1,
    area: areaOf(grade),
    plots: Array.from({ length: START_PLOTS }, () => null),
    water: 0,
    games: 0,
    seen: null,
    weeds: [],
    nextWeed: 1,
    basket: {},
  };
}

/** Plots open with `pages` completed album pages (6, then 6 more per page, at most 24). */
export const plotCount = (pages: number): number =>
  Math.min(MAX_PLOTS, START_PLOTS + PLOTS_PER_PAGE * Math.max(0, Math.floor(pages)));

/** Half steps a plant of this seed needs to be grown. */
export const fullGrowth = (seed: Pick<Seed, 'kind'>): number => 2 * WATERINGS_TO_GROW[seed.kind];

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
  seen: s.seen && [...s.seen],
  weeds: s.weeds.map((w) => ({ ...w })),
  basket: { ...s.basket },
});

/** Every plant `half` half steps on, never past grown. */
function grow(state: GardenState, half: number): void {
  for (const plant of state.plots) {
    const seed = plant && getSeed(plant.seed);
    if (plant && seed) plant.growth = Math.min(fullGrowth(seed), plant.growth + half);
  }
}

/** The plots at least `count` long (new plots empty); never shorter. */
export function withPlots(state: GardenState, count: number): GardenState {
  if (state.plots.length >= count) return state;
  const next = clone(state);
  while (next.plots.length < Math.min(MAX_PLOTS, count)) next.plots.push(null);
  return next;
}

/**
 * The games since the last sync: each grows every plant half a step (rain),
 * every 4th brings a weed (at most 3; on the first of `weedItems` not
 * already a weed, none when there is none), every 5th a fruit on every grown
 * fruit plant. `weedItems`: known items, those due again first
 * (`weedCandidates`). The first sync only notes the games already played.
 */
export function syncGarden(
  state: GardenState,
  games: readonly GameTick[],
  weedItems: readonly ItemKey[] = [],
): { state: GardenState; rain: number; newWeeds: number; newFruit: number } {
  const { fresh, seen } = freshGames(state.seen, games);
  const next = clone(state);
  next.seen = seen;
  let newWeeds = 0;
  let newFruit = 0;
  for (let i = 0; i < fresh.length; i++) {
    next.games++;
    grow(next, 1);
    if (next.games % WEED_EVERY === 0 && next.weeds.length < MAX_WEEDS) {
      const taken = new Set(next.weeds.map((w) => w.item));
      const item = weedItems.find((k) => !taken.has(k));
      if (item) {
        next.weeds.push({ id: `w${next.nextWeed++}`, item });
        newWeeds++;
      }
    }
    if (next.games % FRUIT_EVERY === 0)
      for (const plant of next.plots) {
        const seed = plant && getSeed(plant.seed);
        if (plant && seed?.fruit && stage(plant) === 'grown' && plant.fruit < MAX_FRUIT) {
          plant.fruit++;
          newFruit++;
        }
      }
  }
  return { state: next, rain: fresh.length, newWeeds, newFruit };
}

/** Games the garden must never count as rain: its own watering and weeding rounds. */
export function markOwnGames(state: GardenState, ids: readonly string[]): GardenState {
  return { ...clone(state), seen: withSeen(state.seen, ids) };
}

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
  const waterings = Math.floor(total / CAN_SIZE);
  next.water = total % CAN_SIZE;
  for (let i = 0; i < waterings; i++) grow(next, 2);
  if (waterings > 0)
    for (const plant of next.plots) if (plant && getSeed(plant.seed)) plant.cared = true;
  return { state: next, waterings };
}

/** A weed answered: right pulls it, wrong leaves it for next time. */
export function answerWeed(state: GardenState, weedId: string, right: boolean): GardenState {
  if (!right || !state.weeds.some((w) => w.id === weedId)) return state;
  const next = clone(state);
  next.weeds = next.weeds.filter((w) => w.id !== weedId);
  return next;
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

/** Gives one fruit from the basket to the owl. */
export function giveFruit(state: GardenState, fruit: FruitId): GardenState {
  if (!state.basket[fruit]) return state;
  const next = clone(state);
  next.basket[fruit] = next.basket[fruit]! - 1;
  if (next.basket[fruit] === 0) delete next.basket[fruit];
  return next;
}

/** A seed in an empty open plot (paying is the purchase's, purchases.ts). */
export function plant(state: GardenState, plot: number, seedId: string): GardenState {
  if (!getSeed(seedId) || !isFree(state, plot)) return state;
  const next = clone(state);
  next.plots[plot] = { seed: seedId, growth: 0, fruit: 0, cared: false };
  return next;
}

export const isFree = (state: GardenState, plot: number): boolean =>
  Number.isInteger(plot) && plot >= 0 && plot < state.plots.length && state.plots[plot] === null;

/** Pulls a plant out (the child's choice, after a confirm): the seed is gone. */
export function removePlant(state: GardenState, plot: number): GardenState {
  if (!state.plots[plot]) return state;
  const next = clone(state);
  next.plots[plot] = null;
  return next;
}

/** Moves a plant to another plot (free); onto a planted plot the two swap. */
export function movePlant(state: GardenState, from: number, to: number): GardenState {
  const n = state.plots.length;
  if (!state.plots[from] || from === to || !Number.isInteger(to) || to < 0 || to >= n) return state;
  const next = clone(state);
  [next.plots[from], next.plots[to]] = [next.plots[to], next.plots[from]];
  return next;
}

// ---------------------------------------------------------------- storage

function parsePlant(raw: unknown): Plant | null {
  if (!isRecord(raw) || typeof raw.seed !== 'string') return null;
  const seed = getSeed(raw.seed);
  if (!seed) return null;
  return {
    seed: seed.id,
    growth: isCount(raw.growth) ? Math.min(raw.growth, fullGrowth(seed)) : 0,
    fruit: seed.fruit && isCount(raw.fruit) ? Math.min(raw.fruit, MAX_FRUIT) : 0,
    cared: raw.cared === true,
  };
}

/**
 * A stored or received garden made valid (version 1): unknown seeds and
 * weeds dropped, counts clamped. Anything unreadable gives the empty garden
 * of the grade; never throws.
 */
export function normalizeGarden(raw: unknown, grade: string): GardenState {
  const state = emptyGarden(grade);
  if (!isRecord(raw) || raw.version !== 1) return state;
  if (Array.isArray(raw.plots)) {
    const plots = raw.plots.slice(0, MAX_PLOTS).map(parsePlant);
    while (plots.length < START_PLOTS) plots.push(null);
    state.plots = plots;
  }
  if (isCount(raw.water)) state.water = Math.min(raw.water, CAN_SIZE - 1);
  if (isCount(raw.games)) state.games = raw.games;
  state.seen = parseSeen(raw.seen);
  if (Array.isArray(raw.weeds))
    for (const w of raw.weeds)
      if (
        isRecord(w) &&
        typeof w.id === 'string' &&
        typeof w.item === 'string' &&
        w.item.includes(':') &&
        state.weeds.length < MAX_WEEDS &&
        !state.weeds.some((o) => o.id === w.id)
      )
        state.weeds.push({ id: w.id, item: w.item });
  if (isCount(raw.nextWeed)) state.nextWeed = Math.max(1, raw.nextWeed);
  for (const w of state.weeds) {
    const n = Number(w.id.slice(1));
    if (Number.isInteger(n) && n >= state.nextWeed) state.nextWeed = n + 1;
  }
  if (isRecord(raw.basket))
    for (const [id, n] of Object.entries(raw.basket))
      if (id in FRUITS && isCount(n) && n > 0) state.basket[id as FruitId] = n;
  return state;
}
