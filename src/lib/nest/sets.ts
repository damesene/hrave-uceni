/**
 * Sets of nest things (accounts plan, F6 decisions, "Spending"): owning
 * every item of a set gives an album sticker. Data only lists item ids of
 * the shop's catalogue (sets.test.ts checks they exist and are kept, not
 * eaten); a set once complete stays complete. User level. Pure; relative
 * imports only.
 */
import { isRecord } from '../garden/games.js';

export interface ItemSet {
  id: string;
  name: string;
  emoji: string;
  items: readonly string[];
}

export const SETS: readonly ItemSet[] = [
  {
    id: 'winter',
    name: 'Zimní sbírka',
    emoji: '❄️',
    items: ['beanie', 'scarf', 'sky-snow', 'lantern'],
  },
  {
    id: 'magic',
    name: 'Kouzelnická sbírka',
    emoji: '🪄',
    items: ['wizard-hat', 'cape', 'sky-stars', 'trick-spin'],
  },
  {
    id: 'forest',
    name: 'Lesní kamarádi',
    emoji: '🍄',
    items: ['ladybird', 'snail', 'hedgehog', 'mushroom-lamp'],
  },
  {
    id: 'reading',
    name: 'Čtenářský koutek',
    emoji: '📚',
    items: ['glasses', 'bookshelf', 'hammock'],
  },
  {
    id: 'party',
    name: 'Oslava',
    emoji: '🎉',
    items: ['garland', 'sky-rainbow', 'trick-dance', 'bubble-hello'],
  },
];

const BY_ID = new Map(SETS.map((s) => [s.id, s]));
export const getSet = (id: string): ItemSet | undefined => BY_ID.get(id);

export interface SetsState {
  version: 1;
  /** Sets completed, in order (each once). */
  completed: string[];
}

export const emptySets = (): SetsState => ({ version: 1, completed: [] });

/** How many items of a set are owned. */
export const ownedOf = (set: ItemSet, owned: readonly string[]): number =>
  set.items.filter((id) => owned.includes(id)).length;

/** Notes the sets completed by what is owned now; a set once complete stays so. */
export function syncSets(
  state: SetsState,
  owned: readonly string[],
): { state: SetsState; completed: ItemSet[] } {
  const done = SETS.filter(
    (s) => !state.completed.includes(s.id) && ownedOf(s, owned) === s.items.length,
  );
  if (done.length === 0) return { state, completed: [] };
  return {
    state: { ...state, completed: [...state.completed, ...done.map((s) => s.id)] },
    completed: done,
  };
}

export function normalizeSets(raw: unknown): SetsState {
  const state = emptySets();
  if (!isRecord(raw) || raw.version !== 1 || !Array.isArray(raw.completed)) return state;
  for (const id of raw.completed)
    if (typeof id === 'string' && getSet(id) && !state.completed.includes(id))
      state.completed.push(id);
  return state;
}
