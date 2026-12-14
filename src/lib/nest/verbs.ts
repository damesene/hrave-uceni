/**
 * The verbs of spending acorns (owner, "the owl's world"): one place for the
 * words a child reads on every button and confirm, by what is being got. No
 * "Koupit" and no shop anywhere in the child's UI: the nest's things are
 * "získané", food is given to the owl, seeds are sown, feeder food is poured
 * (`verbs.test.ts` guards every child-facing source). Pure, relative imports
 * only.
 */
import { acorns, acornText, type AcornText } from '../acorns.js';

/** What acorns are spent on: the purchase kinds a child confirms. */
export type VerbKind =
  'item' | 'food' | 'spell' | 'seed' | 'feeder' | 'recolor' | 'column' | 'area' | 'gift' | 'build';

/** The button's verb ("Získat") for each kind. */
export const VERBS: Record<VerbKind, string> = {
  item: 'Získat',
  food: 'Dát sově',
  spell: 'Zakouzlit',
  seed: 'Zasadit',
  feeder: 'Nasypat',
  recolor: 'Přebarvit',
  column: 'Rozšířit',
  area: 'Otevřít',
  gift: 'Darovat',
  build: 'Postavit',
};

/** Taking a thing off the owl or out of the nest, or putting a trick away: one word everywhere. */
export const TAKE_OFF = 'Sundat';

/** What a thing in use says after it was got: worn, placed, a trick switched on. */
export const PUT_ON = 'Použít';

/**
 * The confirm question: "Získat čepici za 8 žaludů?", "Dát sově jablko za 1
 * žalud?", "Zasadit mrkev za 2 žaludy?". `what` in the accusative.
 */
export const askText = (kind: VerbKind, what: string, price: number): AcornText =>
  acornText`${VERBS[kind]} ${what} za ${acorns(price)}?`;

/** The line after it was done ("Hurá, máš ji! 🎉"), by kind. */
export const DONE_TEXT: Record<VerbKind, string> = {
  item: 'Hurá, je tvoje! 🎉',
  food: 'Mňam, děkuju!',
  spell: 'Kouzlo platí do půlnoci ✨',
  seed: 'Zasazeno! 🌱',
  feeder: 'Nasypáno! Teď počkáme, kdo přijde.',
  recolor: 'Přebarveno! 🎨',
  column: 'Záhon je větší! 🌱',
  area: 'Nové místo je tvoje! 🌼',
  gift: 'Darováno! 💛',
  build: 'Postaveno! 🔨',
};
