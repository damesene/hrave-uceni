/**
 * The owl's thought bubble on "Můj pokrok" and in the nest: one thought at a
 * time, chosen by priority from what the wallet already holds (no request):
 *
 * 1. a friend's open wish ("Beruška by si moc přála kytičku 🌼") → the feeder;
 * 2. garden news: a weed grown, then fruit ripe → the garden;
 * 3. gentle hunger, only when the owl is "trochu hladová" → the nest's food;
 * 4. else nothing.
 *
 * Never pressing: no "must", no reproach, no numbers. A thought never names
 * a shop item or a price, so it never pushes the child toward a purchase
 * (owner: the saving goal "Chtěla bych mašli, ještě 1 žalud" was removed;
 * thoughts.test.ts guards it). Pure.
 */
import type { GardenState } from '../garden/garden.js';
import { fruitWaiting } from '../garden/garden.js';
import type { Fullness } from './food.js';
import { getWish, type WishState } from './wishes.js';

export type ThoughtKind = 'wish' | 'weed' | 'fruit' | 'hunger';

/** Where tapping the thought goes. */
export type ThoughtTarget = { to: 'feeder' } | { to: 'garden' } | { to: 'food' };

export interface Thought {
  kind: ThoughtKind;
  /** The thought in the owl's words (first person, short). */
  text: string;
  target: ThoughtTarget;
}

export interface ThoughtInput {
  wishes: WishState | null;
  garden: GardenState | null;
  fullness: Fullness;
}

/** The one thought to show now, or null. */
export function chooseThought(input: ThoughtInput): Thought | null {
  const wish = input.wishes?.open ? getWish(input.wishes.open.id) : undefined;
  if (wish)
    return {
      kind: 'wish',
      text: `${wish.text.replace(/[.!]$/, '')} ${wish.gift.emoji}`,
      target: { to: 'feeder' },
    };
  if (input.garden && input.garden.weeds > 0)
    return { kind: 'weed', text: 'Na zahrádce vyrostl plevel 🌿', target: { to: 'garden' } };
  if (input.garden && fruitWaiting(input.garden) > 0)
    return { kind: 'fruit', text: 'Na zahrádce dozrálo ovoce 🧺', target: { to: 'garden' } };
  if (input.fullness === 'peckish')
    return { kind: 'hunger', text: 'Trochu mi kručí v bříšku 🍓', target: { to: 'food' } };
  return null;
}
