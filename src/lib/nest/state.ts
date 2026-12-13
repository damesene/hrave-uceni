/**
 * The nest's state and the shop's rules as pure functions: what the child owns,
 * what the owl wears, what stands in the nest, when it last ate. The page and
 * (in F6) the API run the same code; every operation returns a new state or
 * says why not, never throws.
 */
import {
  getItem,
  ITEMS,
  itemPlace,
  MAX_ACTIVE_TRICKS,
  SCENE_SLOTS,
  STARTERS,
  unlocked,
  WEAR_SLOTS,
  type NestItem,
  type NestStats,
  type SceneSlot,
  type WearSlot,
} from './catalogue.js';
import { isHue, recolorable } from './colors.js';
import { feed, type Meals } from './food.js';
import { isSpellId, oneSpell } from './spells.js';

export interface NestState {
  version: 1;
  /** Bought (and starter) item ids, in buying order. Never shrinks: bought is forever. */
  owned: string[];
  /** What the owl wears in each slot. */
  worn: Record<WearSlot, string | null>;
  /** What stands in each spot of the nest scene; `home` is never empty. */
  placed: Record<SceneSlot, string | null>;
  /** Food (food.ts). */
  meals: Meals;
  /**
   * Recoloured things (F6): item id to its colour, 1 to `HUES.length - 1`
   * of src/lib/nest/colors.ts (left out: its own colour).
   */
  colors: Record<string, number>;
  /** Spells cast for the day (F6): spell id to the child's local day (`YYYY-MM-DD`) they last until. */
  spells: Record<string, string>;
  /**
   * The active tricks (owner, round 2): owned trick item ids, at most
   * `MAX_ACTIVE_TRICKS`, played in this order when the owl is tapped; never
   * empty while a trick is owned. Swapping is free, like wearing.
   */
  tricks: string[];
}

const STARTER_IDS = STARTERS.map((item) => item.id);

export function emptyNest(): NestState {
  const state: NestState = {
    version: 1,
    owned: [...STARTER_IDS],
    worn: Object.fromEntries(WEAR_SLOTS.map((s) => [s, null])) as NestState['worn'],
    placed: Object.fromEntries(SCENE_SLOTS.map((s) => [s, null])) as NestState['placed'],
    meals: { lastFedAt: null, lastMeal: null, fed: {} },
    colors: {},
    spells: {},
    tricks: STARTERS.filter((item) => item.category === 'tricks').map((item) => item.id),
  };
  for (const item of STARTERS) {
    if ('slot' in item) setSlot(state, item);
  }
  return state;
}

function setSlot(state: NestState, item: NestItem & { slot: WearSlot | SceneSlot }): void {
  if (itemPlace(item) === 'owl') state.worn[item.slot as WearSlot] = item.id;
  else state.placed[item.slot as SceneSlot] = item.id;
}

const clone = (state: NestState): NestState => ({
  ...state,
  owned: [...state.owned],
  worn: { ...state.worn },
  placed: { ...state.placed },
  meals: { ...state.meals, fed: { ...state.meals.fed } },
  colors: { ...state.colors },
  spells: { ...state.spells },
  tricks: [...state.tricks],
});

/** Why something cannot be bought. */
export type BuyRefusal =
  | { reason: 'unknown' }
  | { reason: 'owned' }
  | { reason: 'locked' }
  /** A home before the one it follows. */
  | { reason: 'needs'; item: string }
  | { reason: 'short'; missing: number };

export type CanBuy = { ok: true } | ({ ok: false } & BuyRefusal);

export function canBuy(
  state: NestState,
  item: NestItem | undefined,
  balance: number,
  stats: NestStats,
): CanBuy {
  if (!item) return { ok: false, reason: 'unknown' };
  // Food is eaten, never owned: it can always be bought again.
  if (item.category !== 'food' && state.owned.includes(item.id))
    return { ok: false, reason: 'owned' };
  if (!unlocked(item.unlock, stats)) return { ok: false, reason: 'locked' };
  if (item.requires && !state.owned.includes(item.requires))
    return { ok: false, reason: 'needs', item: item.requires };
  if (balance < item.price) return { ok: false, reason: 'short', missing: item.price - balance };
  return { ok: true };
}

export type Bought = { ok: true; state: NestState; balance: number } | ({ ok: false } & BuyRefusal);

/**
 * One purchase: the price taken, the item owned. Food is eaten at once
 * (`now` is its time); nothing else is put on: that is the page's choice.
 */
export function buy(
  state: NestState,
  itemId: string,
  balance: number,
  stats: NestStats,
  now: number,
): Bought {
  const item = getItem(itemId);
  const check = canBuy(state, item, balance, stats);
  if (!check.ok) return check;
  const next = item!.category === 'food' ? feed(state, item!, now) : clone(state);
  if (item!.category !== 'food') next.owned.push(item!.id);
  return { ok: true, state: next, balance: balance - item!.price };
}

export type Changed =
  | { ok: true; state: NestState }
  | { ok: false; reason: 'unknown' | 'not-owned' | 'wrong-kind' | 'needed' | 'full' };

function owned(state: NestState, itemId: string) {
  const item = getItem(itemId);
  if (!item) return { ok: false as const, reason: 'unknown' as const };
  if (!state.owned.includes(item.id)) return { ok: false as const, reason: 'not-owned' as const };
  return { ok: true as const, item };
}

/** Puts an owned wearable or bubble on the owl (free), replacing what its slot held. */
export function wear(state: NestState, itemId: string): Changed {
  const found = owned(state, itemId);
  if (!found.ok) return found;
  if (itemPlace(found.item) !== 'owl' || !('slot' in found.item))
    return { ok: false, reason: 'wrong-kind' };
  const next = clone(state);
  next.worn[found.item.slot as WearSlot] = found.item.id;
  return { ok: true, state: next };
}

/** Puts an owned friend, decoration, home or sky in the nest (free), replacing its spot's. */
export function place(state: NestState, itemId: string): Changed {
  const found = owned(state, itemId);
  if (!found.ok) return found;
  if (itemPlace(found.item) !== 'scene' || !('slot' in found.item))
    return { ok: false, reason: 'wrong-kind' };
  const next = clone(state);
  next.placed[found.item.slot as SceneSlot] = found.item.id;
  return { ok: true, state: next };
}

/** Wears or places, whichever the item is; a trick is made active while there is room. */
export function use(state: NestState, itemId: string): Changed {
  const item = getItem(itemId);
  if (!item) return { ok: false, reason: 'unknown' };
  if (item.category === 'tricks') return activateTrick(state, itemId);
  return itemPlace(item) === 'owl' ? wear(state, itemId) : place(state, itemId);
}

/**
 * Makes an owned trick active (free). With `MAX_ACTIVE_TRICKS` active it
 * needs `replace`, the active one it takes the place of (`full` without);
 * an active one stays as it is.
 */
export function activateTrick(state: NestState, itemId: string, replace?: string): Changed {
  const found = owned(state, itemId);
  if (!found.ok) return found;
  if (found.item.category !== 'tricks') return { ok: false, reason: 'wrong-kind' };
  if (state.tricks.includes(itemId)) return { ok: true, state };
  const next = clone(state);
  if (replace !== undefined) {
    const at = next.tricks.indexOf(replace);
    if (at < 0) return { ok: false, reason: 'unknown' };
    next.tricks[at] = itemId;
  } else if (next.tricks.length >= MAX_ACTIVE_TRICKS) return { ok: false, reason: 'full' };
  else next.tricks.push(itemId);
  return { ok: true, state: next };
}

/** Puts an active trick aside (free; still owned). The last active one stays: the owl always has a trick. */
export function deactivateTrick(state: NestState, itemId: string): Changed {
  const found = owned(state, itemId);
  if (!found.ok) return found;
  if (found.item.category !== 'tricks') return { ok: false, reason: 'wrong-kind' };
  if (!state.tricks.includes(itemId)) return { ok: true, state };
  if (state.tricks.length <= 1) return { ok: false, reason: 'needed' };
  const next = clone(state);
  next.tricks = next.tricks.filter((id) => id !== itemId);
  return { ok: true, state: next };
}

/** Takes a worn or placed item off (free; it stays owned). The home cannot be taken away. */
export function takeOff(state: NestState, itemId: string): Changed {
  const found = owned(state, itemId);
  if (!found.ok) return found;
  if (!('slot' in found.item)) return { ok: false, reason: 'wrong-kind' };
  if (found.item.slot === 'home') return { ok: false, reason: 'needed' };
  const next = clone(state);
  if (next.worn[found.item.slot as WearSlot] === itemId)
    next.worn[found.item.slot as WearSlot] = null;
  if (next.placed[found.item.slot as SceneSlot] === itemId)
    next.placed[found.item.slot as SceneSlot] = null;
  return { ok: true, state: next };
}

/** Whether the item is worn, placed or (a trick) active now. */
export function inUse(state: NestState, itemId: string): boolean {
  return (
    Object.values(state.worn).includes(itemId) ||
    Object.values(state.placed).includes(itemId) ||
    state.tricks.includes(itemId)
  );
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * A stored or received state made valid: unknown ids dropped, starters owned,
 * only owned items of the right slot worn or placed, a home always placed.
 * Anything unreadable gives the empty nest; never throws.
 */
export function normalizeNest(raw: unknown): NestState {
  const state = emptyNest();
  if (!isRecord(raw) || raw.version !== 1) return state;
  const known = new Set(ITEMS.filter((i) => i.category !== 'food').map((i) => i.id));
  if (Array.isArray(raw.owned))
    for (const id of raw.owned)
      if (typeof id === 'string' && known.has(id) && !state.owned.includes(id))
        state.owned.push(id);
  const fits = (id: unknown, slot: string, where: 'owl' | 'scene'): id is string => {
    if (typeof id !== 'string' || !state.owned.includes(id)) return false;
    const item = getItem(id)!;
    return itemPlace(item) === where && 'slot' in item && item.slot === slot;
  };
  if (isRecord(raw.worn))
    for (const slot of WEAR_SLOTS) {
      const id = raw.worn[slot];
      if (id === null) state.worn[slot] = null;
      else if (fits(id, slot, 'owl')) state.worn[slot] = id;
    }
  if (isRecord(raw.placed))
    for (const slot of SCENE_SLOTS) {
      const id = raw.placed[slot];
      if (id === null && slot !== 'home') state.placed[slot] = null;
      else if (fits(id, slot, 'scene')) state.placed[slot] = id;
    }
  state.meals = normalizeMeals(raw.meals);
  if (isRecord(raw.colors))
    for (const [id, hue] of Object.entries(raw.colors))
      if (state.owned.includes(id) && recolorable(getItem(id)) && isHue(hue))
        state.colors[id] = hue;
  if (isRecord(raw.spells)) {
    for (const [id, day] of Object.entries(raw.spells))
      if (isSpellId(id) && typeof day === 'string' && DAY_PATTERN.test(day)) state.spells[id] = day;
    state.spells = oneSpell(state.spells);
  }
  state.tricks = normalizeTricks(raw.tricks, state.owned);
  return state;
}

/**
 * The active tricks made valid: owned tricks only, once each, at most
 * `MAX_ACTIVE_TRICKS`. Missing (a nest from before active tricks) or left
 * empty while tricks are owned: the owned ones in the catalogue's order, up to
 * the limit.
 */
function normalizeTricks(raw: unknown, ownedIds: readonly string[]): string[] {
  const isOwnedTrick = (id: unknown): id is string =>
    typeof id === 'string' && ownedIds.includes(id) && getItem(id)?.category === 'tricks';
  const out: string[] = [];
  if (Array.isArray(raw))
    for (const id of raw)
      if (isOwnedTrick(id) && !out.includes(id) && out.length < MAX_ACTIVE_TRICKS) out.push(id);
  if (out.length > 0) return out;
  return ITEMS.filter((i) => i.category === 'tricks' && ownedIds.includes(i.id))
    .slice(0, MAX_ACTIVE_TRICKS)
    .map((i) => i.id);
}

const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function normalizeMeals(raw: unknown): Meals {
  const meals: Meals = { lastFedAt: null, lastMeal: null, fed: {} };
  if (!isRecord(raw)) return meals;
  if (typeof raw.lastFedAt === 'number' && Number.isFinite(raw.lastFedAt))
    meals.lastFedAt = raw.lastFedAt;
  if (raw.lastMeal === 'snack' || raw.lastMeal === 'meal' || raw.lastMeal === 'feast')
    meals.lastMeal = raw.lastMeal;
  if (isRecord(raw.fed))
    for (const [id, n] of Object.entries(raw.fed))
      if (getItem(id)?.category === 'food' && typeof n === 'number' && Number.isInteger(n) && n > 0)
        meals.fed[id] = n;
  return meals;
}
