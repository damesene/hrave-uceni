/**
 * Sets of nest things (accounts plan, F6 decisions, "Spending"): owning
 * every item of a set gives an album sticker. Data only lists item ids of
 * the shop's catalogue (sets.test.ts checks they exist and are kept, not
 * eaten). Nothing is stored: bought things are never lost, so a set once
 * complete stays complete, and completion is read from what the nest owns.
 * Pure; relative imports only.
 */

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
    items: ['garland', 'sky-fireflies', 'trick-dance', 'bubble-hello'],
  },
];

const BY_ID = new Map(SETS.map((s) => [s.id, s]));
export const getSet = (id: string): ItemSet | undefined => BY_ID.get(id);

/** How many items of a set are owned. */
export const ownedOf = (set: ItemSet, owned: readonly string[]): number =>
  set.items.filter((id) => owned.includes(id)).length;

export const isComplete = (set: ItemSet, owned: readonly string[]): boolean =>
  ownedOf(set, owned) === set.items.length;

/** The sets complete with what is owned, in their order. */
export const completedSets = (owned: readonly string[]): ItemSet[] =>
  SETS.filter((s) => isComplete(s, owned));
