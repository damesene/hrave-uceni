/**
 * The feeder for forest visitors (accounts plan, F6 decisions, "Spending"):
 * the child puts food in it (bought with acorns), the visitor that food
 * brings comes with the next game played and stays that local day. Who
 * comes is decided by the food, never by chance. Each new visitor is an
 * album sticker ("Návštěvy"). One feeder per child (user level, not per
 * grade). Pure functions over `FeederState`; relative imports only.
 */
import {
  dayOf,
  freshGames,
  isRecord,
  parseSeen,
  DAY_PATTERN,
  type GameTick,
} from '../garden/games.js';
import type { UnlockRule } from './catalogue.js';

export type VisitorId = 'squirrel' | 'sparrow' | 'hedgehog' | 'jay' | 'hare' | 'deer' | 'badger';

export interface Visitor {
  id: VisitorId;
  /** "Veverka". */
  name: string;
  /** For screen readers and the album sticker's face. */
  emoji: string;
  /** "Přišla veverka!" (the verb agrees with the visitor). */
  arrived: string;
}

export const VISITORS: Record<VisitorId, Visitor> = {
  squirrel: { id: 'squirrel', name: 'Veverka', emoji: '🐿️', arrived: 'Přiběhla veverka!' },
  sparrow: { id: 'sparrow', name: 'Vrabec', emoji: '🐦', arrived: 'Přiletěl vrabec!' },
  hedgehog: { id: 'hedgehog', name: 'Ježek', emoji: '🦔', arrived: 'Přiťapal ježek!' },
  jay: { id: 'jay', name: 'Sojka', emoji: '🪶', arrived: 'Přiletěla sojka!' },
  hare: { id: 'hare', name: 'Zajíc', emoji: '🐇', arrived: 'Přiskákal zajíc!' },
  deer: { id: 'deer', name: 'Srnka', emoji: '🦌', arrived: 'Přišla srnka!' },
  badger: { id: 'badger', name: 'Jezevec', emoji: '🦡', arrived: 'Přišel jezevec!' },
};

export interface FeederFood {
  id: string;
  name: string;
  /** "Dát do krmítka žaludy za 1 🌰?" */
  accusative: string;
  emoji: string;
  price: number;
  /** The one visitor this food brings. */
  visitor: VisitorId;
  unlock: UnlockRule;
}

const none: UnlockRule = { kind: 'none' };

/** Owner: acorn 1 squirrel, seeds 1 sparrow, apple 2 hedgehog, berries 2 jay; rarer guests unlock by learning. */
export const FEEDER_FOODS: readonly FeederFood[] = [
  {
    id: 'acorns',
    name: 'Žaludy',
    accusative: 'žaludy',
    emoji: '🌰',
    price: 1,
    visitor: 'squirrel',
    unlock: none,
  },
  {
    id: 'seeds',
    name: 'Semínka',
    accusative: 'semínka',
    emoji: '🌻',
    price: 1,
    visitor: 'sparrow',
    unlock: none,
  },
  {
    id: 'apple',
    name: 'Jablíčko',
    accusative: 'jablíčko',
    emoji: '🍎',
    price: 2,
    visitor: 'hedgehog',
    unlock: none,
  },
  {
    id: 'berries',
    name: 'Bobule',
    accusative: 'bobule',
    emoji: '🫐',
    price: 2,
    visitor: 'jay',
    unlock: none,
  },
  {
    id: 'carrot',
    name: 'Mrkev',
    accusative: 'mrkev',
    emoji: '🥕',
    price: 2,
    visitor: 'hare',
    unlock: { kind: 'known-facts', count: 20 },
  },
  {
    id: 'hay',
    name: 'Seno',
    accusative: 'seno',
    emoji: '🌾',
    price: 2,
    visitor: 'deer',
    unlock: { kind: 'known-words', count: 20 },
  },
  {
    id: 'honey',
    name: 'Med',
    accusative: 'med',
    emoji: '🍯',
    price: 2,
    visitor: 'badger',
    unlock: { kind: 'known-words', count: 40 },
  },
];

const FOOD_BY_ID = new Map(FEEDER_FOODS.map((f) => [f.id, f]));
export const getFeederFood = (id: string): FeederFood | undefined => FOOD_BY_ID.get(id);

export interface FeederState {
  version: 1;
  /** The food waiting in the feeder, or empty. */
  food: string | null;
  /** The last visitor and the local day it came (it stays that day). */
  visitor: { id: VisitorId; day: string } | null;
  /** Every visitor that has come, in order of the first visit (the album's stickers). */
  visited: VisitorId[];
  /** Game ids already counted, null before the first sync. */
  seen: string[] | null;
}

export function emptyFeeder(): FeederState {
  return { version: 1, food: null, visitor: null, visited: [], seen: null };
}

/** Food can go in only when the feeder is empty. */
export const canFill = (state: FeederState): boolean => state.food === null;

/** Puts food in (paying is the purchase's, purchases.ts). */
export function fill(state: FeederState, foodId: string): FeederState {
  if (!getFeederFood(foodId) || !canFill(state)) return state;
  return { ...state, visited: [...state.visited], food: foodId };
}

/**
 * The games since the last sync: with food in the feeder, the first of them
 * brings the food's visitor (today, by the device's day `now`) and the food
 * is eaten. The first sync only notes the games already played.
 */
export function syncFeeder(
  state: FeederState,
  games: readonly GameTick[],
  now: number,
): { state: FeederState; arrived: VisitorId | null; first: boolean } {
  const { fresh, seen } = freshGames(state.seen, games);
  const next: FeederState = { ...state, visited: [...state.visited], seen };
  const food = state.food && getFeederFood(state.food);
  if (fresh.length === 0 || !food) return { state: next, arrived: null, first: false };
  const first = !next.visited.includes(food.visitor);
  if (first) next.visited.push(food.visitor);
  next.visitor = { id: food.visitor, day: dayOf(now) };
  next.food = null;
  return { state: next, arrived: food.visitor, first };
}

/** The visitor in the nest today, or null (it stays the local day it came). */
export function visitorToday(state: FeederState, now: number): VisitorId | null {
  return state.visitor && state.visitor.day === dayOf(now) ? state.visitor.id : null;
}

export function normalizeFeeder(raw: unknown): FeederState {
  const state = emptyFeeder();
  if (!isRecord(raw) || raw.version !== 1) return state;
  if (typeof raw.food === 'string' && getFeederFood(raw.food)) state.food = raw.food;
  const v = raw.visitor;
  if (isRecord(v) && typeof v.id === 'string' && v.id in VISITORS && typeof v.day === 'string')
    if (DAY_PATTERN.test(v.day)) state.visitor = { id: v.id as VisitorId, day: v.day };
  if (Array.isArray(raw.visited))
    for (const id of raw.visited)
      if (typeof id === 'string' && id in VISITORS && !state.visited.includes(id as VisitorId))
        state.visited.push(id as VisitorId);
  if (state.visitor && !state.visited.includes(state.visitor.id))
    state.visited.push(state.visitor.id);
  state.seen = parseSeen(raw.seen);
  return state;
}
