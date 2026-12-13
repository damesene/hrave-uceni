/**
 * `give-fruit` (free, F6b): one produce from the basket to the owl ("Mňam,
 * děkuju!"; a treat, not the nest's food). Rides with the results batch
 * (`changes.ts`). `{ fruit: 'carrot' }` (any produce id the basket holds).
 */
import { takeFromBasket } from '../../garden/garden.js';
import type { PurchaseKind } from '../purchase.js';
import { gardenOf, withGarden } from '../yard.js';
import { isAreaArg } from '../garden-args.js';

export const giveFruitChange: PurchaseKind<{ fruit: string }> = {
  kind: 'give-fruit',
  parse(args) {
    const { fruit, ...rest } = args;
    // An id like an area's: produce no longer in the data can still be given.
    return isAreaArg(fruit) && !Object.keys(rest).length ? { fruit } : null;
  },
  price(wallet, { fruit }) {
    return gardenOf(wallet).basket[fruit] ? { ok: true, price: 0 } : { ok: false, reason: 'empty' };
  },
  apply(wallet, { fruit }) {
    return withGarden(wallet, takeFromBasket(gardenOf(wallet), fruit));
  },
};
