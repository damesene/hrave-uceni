/**
 * `give-fruit` (free, F6b): one produce from the basket to the owl ("Dát
 * sově"): she eats it, a meal of its size (`OWL_MEALS`, food.ts), so her
 * fullness follows (owner, 2026-12-14: food is only grown, never bought).
 * Rides with the results batch (`changes.ts`). `{ fruit: 'carrot' }` (a
 * produce the owl eats that the basket holds).
 */
import { takeFromBasket } from '../../garden/garden.js';
import { feed, owlEats } from '../../nest/food.js';
import type { PurchaseKind } from '../purchase.js';
import { gardenOf, withGarden } from '../yard.js';

export const giveFruitChange: PurchaseKind<{ fruit: string }> = {
  kind: 'give-fruit',
  parse(args) {
    const { fruit, ...rest } = args;
    return owlEats(fruit) && !Object.keys(rest).length ? { fruit } : null;
  },
  price(wallet, { fruit }) {
    return gardenOf(wallet).basket[fruit] ? { ok: true, price: 0 } : { ok: false, reason: 'empty' };
  },
  apply(wallet, { fruit }, ctx) {
    const garden = gardenOf(wallet);
    if (!garden.basket[fruit]) return wallet;
    return {
      ...withGarden(wallet, takeFromBasket(garden, fruit)),
      nest: feed(wallet.nest, fruit, ctx.now),
    };
  },
};
