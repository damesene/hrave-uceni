/**
 * Feeding the owl: a treat from the garden's basket ("Dát sově", the free
 * change `basket-food`; owner, 2026-12-14: food is only grown, never bought),
 * never a duty (owner). Fullness is
 * computed from the last meal and the time now: no timers, no requests,
 * nothing stored per tick. It shows in the nest (and as the owl's gentle
 * thought) and never touches the games. Pure; relative imports only (the
 * API runs it). Three friendly states and nothing beyond them: no starving, no
 * sickness, no sadness, no countdown. Feeding a full owl is a treat.
 */
import { isProduce, type ProduceId } from '../garden/seeds.js';
import type { NestState } from './state.js';

/** How long a meal keeps the owl "najedená". */
export type MealSize = 'snack' | 'meal' | 'feast';

/**
 * What the owl eats from the basket, and how big a meal each is. Hay and
 * leaves are for the deer and the hedgehog, not for her.
 */
export const OWL_MEALS: Readonly<Partial<Record<ProduceId, MealSize>>> = {
  strawberry: 'snack',
  currant: 'snack',
  carrot: 'snack',
  lettuce: 'snack',
  'sunflower-seeds': 'snack',
  grain: 'snack',
  apple: 'meal',
  hazelnut: 'meal',
  honey: 'feast',
};

/** Whether the owl eats this produce. */
export const owlEats = (v: unknown): v is ProduceId => isProduce(v) && OWL_MEALS[v] !== undefined;

export interface Meals {
  /** When the owl last ate (ms since 1970), or never. */
  lastFedAt: number | null;
  /** The size of that meal. */
  lastMeal: MealSize | null;
  /** How many times each produce was eaten, for fun. */
  fed: Record<string, number>;
}

/** `full` "najedená", `content` "spokojená", `peckish` "trochu hladová" (the most there is). */
export type Fullness = 'full' | 'content' | 'peckish';

const HOUR = 60 * 60 * 1000;

/** How long a meal keeps the owl full. */
export const FULL_HOURS: Record<MealSize, number> = { snack: 8, meal: 16, feast: 24 };

/** From this long after the last meal she is "trochu hladová", and stays so however long. */
export const PECKISH_AFTER_HOURS = 72;

export const FULLNESS_TEXT: Record<Fullness, string> = {
  full: 'Sova je najedená',
  content: 'Sova je spokojená',
  peckish: 'Sova je trochu hladová',
};

export function fullness(state: Pick<NestState, 'meals'>, now: number): Fullness {
  const meals = state.meals;
  // Never fed: a new owl is content, not hungry.
  if (meals.lastFedAt === null) return 'content';
  const full = FULL_HOURS[meals.lastMeal ?? 'snack'] * HOUR;
  const since = now - meals.lastFedAt;
  // The device clock went back: never worse than content, and full while it may be true.
  if (since < 0) return -since <= full ? 'full' : 'content';
  if (since < full) return 'full';
  if (since < PECKISH_AFTER_HOURS * HOUR) return 'content';
  return 'peckish';
}

/**
 * The owl eats produce from the basket (full or not: a full owl enjoys a
 * treat and stays full). Not something she eats: the state unchanged. Taking
 * it from the basket is the change's (`kinds/basket-food.ts`), which calls this.
 */
export function feed(state: NestState, produce: string, now: number): NestState {
  if (!owlEats(produce)) return state;
  const fed = state.meals.fed;
  return {
    ...state,
    owned: [...state.owned],
    worn: { ...state.worn },
    placed: { ...state.placed },
    meals: {
      lastFedAt: now,
      lastMeal: OWL_MEALS[produce]!,
      fed: { ...fed, [produce]: (fed[produce] ?? 0) + 1 },
    },
  };
}

/** What she says after eating: "Mňam, děkuju!" whether she was hungry or not. */
export const THANKS = 'Mňam, děkuju!';
