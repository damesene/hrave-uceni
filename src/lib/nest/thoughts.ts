/**
 * The owl's thought bubble on "Můj pokrok" and in the nest: one thought at a
 * time, chosen by priority from what the wallet already holds (no request):
 *
 * 1. a friend's open wish ("Beruška by si moc přála jahůdku 🍓") → the
 *    friend's place in the world;
 * 2. garden news: a weed grown, then fruit ripe → its bed in the world,
 *    then honey waiting in the hive → the meadow (owner, 2026-12-14);
 * 3. gentle hunger, only when the owl is "trochu hladová" → the garden
 *    with its basket (owner, 2026-12-14: food is only grown, never bought);
 * 4. else nothing.
 *
 * Never pressing: no "must", no reproach, no numbers. A thought never names
 * a shop item or a price, so it never pushes the child toward a purchase
 * (owner: the saving goal "Chtěla bych mašli, ještě 1 žalud" was removed;
 * thoughts.test.ts guards it). Pure.
 */
import { openAreas, type GardenState } from '../garden/garden.js';
import {
  placeOfAnimal,
  placeWithFruit,
  placeWithWeed,
  placeOfArea,
  type PlaceId,
} from '../world/places.js';
import { HIVE_AREA } from '../world/things.js';
import type { Fullness } from './food.js';
import { getWish, type WishState } from './wishes.js';

export type ThoughtKind = 'wish' | 'weed' | 'fruit' | 'honey' | 'hunger';

/** Where tapping the thought goes. */
export type ThoughtTarget = { to: 'world'; place: PlaceId };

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
  /** Honey waiting in the beehive (`ThingsState.honey`); left out, none. */
  honey?: number;
}

/** The one thought to show now, or null. */
export function chooseThought(input: ThoughtInput): Thought | null {
  const wish = input.wishes?.open ? getWish(input.wishes.open.id) : undefined;
  const garden = input.garden;
  if (wish)
    return {
      kind: 'wish',
      text: `${wish.text.replace(/[.!]$/, '')} ${wish.gift.emoji}`,
      target: {
        to: 'world',
        place: garden ? placeOfAnimal(wish.friend, garden) : 'nest',
      },
    };
  const weedPlace = garden?.weeds.length ? (placeWithWeed(garden) ?? 'flowerbed') : null;
  if (weedPlace)
    return {
      kind: 'weed',
      text: 'Na zahrádce vyrostl plevel 🌿',
      target: { to: 'world', place: weedPlace },
    };
  const fruit = garden ? placeWithFruit(garden) : null;
  if (fruit)
    return {
      kind: 'fruit',
      text: 'Na zahrádce dozrála úroda 🧺',
      target: { to: 'world', place: fruit },
    };
  if ((input.honey ?? 0) > 0)
    return {
      kind: 'honey',
      text: 'Včelky nanosily med 🍯',
      target: { to: 'world', place: placeOfArea(HIVE_AREA) ?? 'meadow' },
    };
  if (input.fullness === 'peckish') {
    // The first bed's basket: what the owl eats is grown there.
    const first = garden ? openAreas(garden)[0] : undefined;
    return {
      kind: 'hunger',
      text: 'Trochu mi kručí v bříšku 🍓',
      target: { to: 'world', place: (first && placeOfArea(first)) ?? 'flowerbed' },
    };
  }
  return null;
}
