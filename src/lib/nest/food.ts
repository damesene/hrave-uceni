/**
 * Feeding the owl: a gentle use for acorns, never a duty (owner). Fullness is
 * computed from the last meal and the time now: no timers, no requests,
 * nothing stored per tick. It only shows in the nest and never touches the
 * games. Three friendly states and nothing beyond them: no starving, no
 * sickness, no sadness, no countdown. Feeding a full owl is a treat.
 */
import type { MealSize, NestItem } from './catalogue.js';
import type { NestState } from './state.js';

export interface Meals {
  /** When the owl last ate (ms since 1970), or never. */
  lastFedAt: number | null;
  /** The size of that meal. */
  lastMeal: MealSize | null;
  /** How many times each food was eaten, for fun. */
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
 * The owl eats (full or not: a full owl enjoys a treat and stays full). Not
 * food: the state unchanged. Paying is `buy`'s (state.ts), which calls this.
 */
export function feed(state: NestState, food: NestItem, now: number): NestState {
  if (food.category !== 'food') return state;
  const fed = state.meals.fed;
  return {
    ...state,
    owned: [...state.owned],
    worn: { ...state.worn },
    placed: { ...state.placed },
    meals: {
      lastFedAt: now,
      lastMeal: food.meal,
      fed: { ...fed, [food.id]: (fed[food.id] ?? 0) + 1 },
    },
  };
}

/** What she says after eating: "Mňam, děkuju!" whether she was hungry or not. */
export const THANKS = 'Mňam, děkuju!';
