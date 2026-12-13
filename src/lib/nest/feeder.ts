/**
 * The feeder for forest visitors (accounts plan, F6 decisions, "Spending"):
 * the child puts food in it (bought with acorns, `kinds/feeder.ts`), the
 * visitor that food brings comes with the next game finished and stays that
 * local day (the game's). Who comes is decided by the food, never by chance.
 * Each new visitor is an album sticker ("Návštěvy"). One feeder per child,
 * kept in the wallet (`src/lib/economy/yard.ts`). Pure; relative imports only.
 */
import { ACORN_PICTURE } from '../acorns.js';
import { FEEDER_TERMS, type Unlock } from '../economy/numbers.js';
import type { ProduceId } from '../garden/seeds.js';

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
  /** "Dát do krmítka žaludy za 1 žalud?" */
  accusative: string;
  /** An emoji, or `ACORN_PICTURE`: the acorns are the drawn acorn, never the chestnut emoji. */
  emoji: string;
  /** The one visitor this food brings. */
  visitor: VisitorId;
  /** From `FEEDER_TERMS`. */
  price: number;
  unlock: Unlock;
  /**
   * Produce from the garden's basket that does as this food, free and
   * without the unlock ("Garden v2", `kinds/basket-feeder.ts`).
   */
  produce?: ProduceId[];
}

/** Owner: acorn squirrel, seeds sparrow, apple hedgehog, berries jay; rarer guests unlock by learning. */
/**
 * Garden produce stands in (owner): a nut for the squirrel, sunflower seeds
 * for the sparrow, an apple for the hedgehog, berries for the jay, a carrot
 * for the hare.
 */
const RAW: readonly Omit<FeederFood, 'price' | 'unlock'>[] = [
  {
    id: 'acorns',
    name: 'Žaludy',
    accusative: 'žaludy',
    emoji: ACORN_PICTURE,
    visitor: 'squirrel',
    produce: ['hazelnut'],
  },
  {
    id: 'seeds',
    name: 'Semínka',
    accusative: 'semínka',
    emoji: '🌻',
    visitor: 'sparrow',
    produce: ['sunflower-seeds'],
  },
  {
    id: 'apple',
    name: 'Jablíčko',
    accusative: 'jablíčko',
    emoji: '🍎',
    visitor: 'hedgehog',
    produce: ['apple', 'pear'],
  },
  {
    id: 'berries',
    name: 'Bobule',
    accusative: 'bobule',
    emoji: '🫐',
    visitor: 'jay',
    produce: ['cherry', 'blueberry', 'currant', 'rosehip', 'strawberry', 'raspberry'],
  },
  {
    id: 'carrot',
    name: 'Mrkev',
    accusative: 'mrkev',
    emoji: '🥕',
    visitor: 'hare',
    produce: ['carrot'],
  },
  {
    id: 'hay',
    name: 'Seno',
    accusative: 'seno',
    emoji: '🌾',
    visitor: 'deer',
  },
  {
    id: 'honey',
    name: 'Med',
    accusative: 'med',
    emoji: '🍯',
    visitor: 'badger',
  },
];

export const FEEDER_FOODS: readonly FeederFood[] = RAW.map((food) => ({
  ...food,
  ...FEEDER_TERMS[food.id],
}));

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
}

export function emptyFeeder(): FeederState {
  return { version: 1, food: null, visitor: null, visited: [] };
}

/** Food can go in only when the feeder is empty. */
export const canFill = (state: FeederState): boolean => state.food === null;

/** Puts food in (paying is the purchase's). */
export function fill(state: FeederState, foodId: string): FeederState {
  if (!getFeederFood(foodId) || !canFill(state)) return state;
  return { ...state, visited: [...state.visited], food: foodId };
}

/**
 * A game finished on the local day `day`: with food in the feeder, its
 * visitor comes that day and the food is eaten.
 */
export function visit(state: FeederState, day: string): FeederState {
  const food = state.food && getFeederFood(state.food);
  if (!food) return state;
  const visited = state.visited.includes(food.visitor)
    ? [...state.visited]
    : [...state.visited, food.visitor];
  return { ...state, food: null, visitor: { id: food.visitor, day }, visited };
}

/** The visitor at the nest on the local day `today`, or null (it stays the day it came). */
export function visitorToday(state: FeederState, today: string): VisitorId | null {
  return state.visitor && state.visitor.day === today ? state.visitor.id : null;
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const isVisitor = (v: unknown): v is VisitorId =>
  typeof v === 'string' && Object.hasOwn(VISITORS, v);

/** A stored feeder made valid (unknown food and visitors dropped); never throws. */
export function normalizeFeeder(raw: unknown): FeederState {
  const state = emptyFeeder();
  if (!isRecord(raw) || raw.version !== 1) return state;
  if (typeof raw.food === 'string' && getFeederFood(raw.food)) state.food = raw.food;
  const v = raw.visitor;
  if (isRecord(v) && isVisitor(v.id) && typeof v.day === 'string' && DAY.test(v.day))
    state.visitor = { id: v.id, day: v.day };
  if (Array.isArray(raw.visited))
    for (const id of raw.visited)
      if (isVisitor(id) && !state.visited.includes(id)) state.visited.push(id);
  if (state.visitor && !state.visited.includes(state.visitor.id))
    state.visited.push(state.visitor.id);
  return state;
}
