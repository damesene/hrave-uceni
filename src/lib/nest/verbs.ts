/**
 * The verbs of spending acorns (owner, "the owl's world"): one place for the
 * words a child reads on every button and confirm, by what is being got. No
 * "Koupit" and no shop anywhere in the child's UI: the nest's things are
 * "získané", seeds are sown, things in the world are built
 * (`verbs.test.ts` guards every child-facing source). Food is never bought
 * (owner, 2026-12-14): the basket's verbs (`BASKET_VERBS`) give it for free.
 * Pure, relative imports only.
 */
import { acorns, acornText, type AcornText } from '../acorns.js';

/** What acorns are spent on: the purchase kinds a child confirms (`PURCHASES`). */
export type VerbKind = 'item' | 'spell' | 'seed' | 'recolor' | 'column' | 'area' | 'build';

/** The button's verb ("Získat") for each kind. */
export const VERBS: Record<VerbKind, string> = {
  item: 'Získat',
  spell: 'Zakouzlit',
  seed: 'Zasadit',
  recolor: 'Přebarvit',
  column: 'Rozšířit',
  area: 'Otevřít',
  build: 'Postavit',
};

/** What is done with produce from the basket, free (the free changes `basket-food`, to the owl or a feeding place, and `basket-gift`). */
export const BASKET_VERBS = {
  owl: 'Dát sově',
  feeder: 'Nasypat',
  wish: 'Darovat',
} as const;

/** Taking a thing off the owl or out of the nest, or putting a trick away: one word everywhere. */
export const TAKE_OFF = 'Sundat';

/** What a thing in use says after it was got: worn, placed, a trick switched on. */
export const PUT_ON = 'Použít';

/**
 * The confirm question: "Získat čepici za 8 žaludů?", "Zasadit mrkev za 2
 * žaludy?". `what` in the accusative.
 */
export const askText = (kind: VerbKind, what: string, price: number): AcornText =>
  acornText`${VERBS[kind]} ${what} za ${acorns(price)}?`;

/** The line after it was done ("Hurá, máš ji! 🎉"), by kind. */
export const DONE_TEXT: Record<VerbKind, string> = {
  item: 'Hurá, je tvoje! 🎉',
  spell: 'Kouzlo platí do půlnoci ✨',
  seed: 'Zasazeno! 🌱',
  recolor: 'Přebarveno! 🎨',
  column: 'Záhon je větší! 🌱',
  area: 'Nové místo je tvoje! 🌼',
  build: 'Postaveno! 🔨',
};
