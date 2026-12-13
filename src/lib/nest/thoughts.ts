/**
 * The owl's thought bubble on "Můj pokrok" and in the nest: one thought at a
 * time, chosen by priority from what the wallet already holds (no request):
 *
 * 1. a friend's open wish ("Beruška by si moc přála kytičku 🌼") → the feeder;
 * 2. garden news: a weed grown, then fruit ripe → the garden;
 * 3. gentle hunger, only when the owl is "trochu hladová" → the nest's food;
 * 4. a saving goal: the cheapest thing not owned, unlocked and not yet
 *    affordable, when the acorns reach `GOAL_SHARE` of its price or more →
 *    that thing in the shop;
 * 5. else nothing.
 *
 * Never pressing: no "must", no reproach, no numbers but the acorns still
 * missing. Pure.
 */
import type { GardenState } from '../garden/garden.js';
import { fruitWaiting } from '../garden/garden.js';
import { ITEMS, type NestItem, type NestStats } from './catalogue.js';
import type { Fullness } from './food.js';
import { canBuy, type NestState } from './state.js';
import { getWish, type WishState } from './wishes.js';

/** A saving goal shows from this share of the price (owner: within about 20%). */
export const GOAL_SHARE = 0.8;

export type ThoughtKind = 'wish' | 'weed' | 'fruit' | 'hunger' | 'goal';

/** Where tapping the thought goes. */
export type ThoughtTarget =
  { to: 'feeder' } | { to: 'garden' } | { to: 'food' } | { to: 'item'; item: string };

export interface Thought {
  kind: ThoughtKind;
  /** The thought in the owl's words (first person, short). */
  text: string;
  target: ThoughtTarget;
  /** A saving goal's thing (drawn in the bubble). */
  item?: string;
}

export interface ThoughtInput {
  wishes: WishState | null;
  garden: GardenState | null;
  fullness: Fullness;
  nest: NestState;
  balance: number;
  stats: NestStats;
}

/** The thing to save for (see the module comment), or null. */
export function savingGoal(
  nest: NestState,
  balance: number,
  stats: NestStats,
): { item: NestItem; missing: number } | null {
  const short = ITEMS.filter((item) => item.category !== 'food' && !item.starter)
    .map((item) => ({ item, check: canBuy(nest, item, balance, stats) }))
    .filter(({ check }) => !check.ok && check.reason === 'short')
    .map(({ item }) => item)
    .sort((a, b) => a.price - b.price || a.id.localeCompare(b.id));
  const item = short[0];
  if (!item || balance < item.price * GOAL_SHARE) return null;
  return { item, missing: item.price - balance };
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
  const goal = savingGoal(input.nest, input.balance, input.stats);
  if (goal)
    return {
      kind: 'goal',
      text: `Chtěla bych ${goal.item.accusative}, ještě ${goal.missing}\u00a0🌰`,
      target: { to: 'item', item: goal.item.id },
      item: goal.item.id,
    };
  return null;
}
