/**
 * `basket-feeder` (free, "Garden v2"): the empty feeder filled with produce
 * from the basket that stands in for a food (`FeederFood.produce`: a carrot
 * for the hare, nuts for the squirrel), no acorns and no unlock (grown at
 * home). Rides with the results batch (`changes.ts`). `{ food: 'carrot' }`.
 */
import { inBasket, takeFromBasket } from '../../garden/garden.js';
import { canFill, fill, getFeederFood } from '../../nest/feeder.js';
import type { PurchaseKind } from '../purchase.js';
import { withPart } from '../wallet.js';
import { FEEDER, feederOf, gardenOf, withGarden } from '../yard.js';

export const basketFeederChange: PurchaseKind<{ food: string }> = {
  kind: 'basket-feeder',
  parse(args) {
    const { food, ...rest } = args;
    if (typeof food !== 'string' || !getFeederFood(food)?.produce || Object.keys(rest).length)
      return null;
    return { food };
  },
  price(wallet, { food }) {
    if (!canFill(feederOf(wallet))) return { ok: false, reason: 'full' };
    return inBasket(gardenOf(wallet), getFeederFood(food)!.produce!)
      ? { ok: true, price: 0 }
      : { ok: false, reason: 'empty' };
  },
  apply(wallet, { food }) {
    const garden = gardenOf(wallet);
    const produce = inBasket(garden, getFeederFood(food)!.produce!);
    if (!produce || !canFill(feederOf(wallet))) return wallet;
    return withPart(
      withGarden(wallet, takeFromBasket(garden, produce)),
      FEEDER,
      fill(feederOf(wallet), food),
    );
  },
};
