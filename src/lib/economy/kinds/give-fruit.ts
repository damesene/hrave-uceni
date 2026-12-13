/**
 * `give-fruit` (free, F6b): one fruit from the basket of the account grade's
 * garden to the owl ("Mňam, děkuju!"; a treat, not the nest's food). Rides
 * with the results batch (`changes.ts`). `{ fruit: 'apple' }`.
 */
import { giveFruit } from '../../garden/garden.js';
import { FRUITS, type FruitId } from '../../garden/seeds.js';
import type { PurchaseKind } from '../purchase.js';
import { gardenOf, withGarden } from '../yard.js';

export const giveFruitChange: PurchaseKind<{ fruit: FruitId }> = {
  kind: 'give-fruit',
  parse(args) {
    const { fruit, ...rest } = args;
    if (typeof fruit !== 'string' || !Object.hasOwn(FRUITS, fruit) || Object.keys(rest).length)
      return null;
    return { fruit: fruit as FruitId };
  },
  price(wallet, { fruit }, ctx) {
    return gardenOf(wallet, ctx.grade).basket[fruit]
      ? { ok: true, price: 0 }
      : { ok: false, reason: 'empty' };
  },
  apply(wallet, { fruit }, ctx) {
    return withGarden(wallet, ctx.grade, giveFruit(gardenOf(wallet, ctx.grade), fruit));
  },
};
