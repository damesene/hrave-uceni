/**
 * `basket-feeder` (free, "Garden v2"): an empty feeding place filled with
 * produce from the basket that is its food (`Food.produce`: a carrot for the
 * hare, nuts for the squirrel), the only way to feed (owner, 2026-12-14:
 * food is only grown, never bought), at a feeding place that stands
 * (`things.ts`). Rides with the results batch (`changes.ts`).
 * `{ food: 'carrot' }`.
 */
import { inBasket, takeFromBasket } from '../../garden/garden.js';
import { canFill, fill, getFood } from '../../nest/animals.js';
import type { PurchaseKind } from '../purchase.js';
import { feedingOpen } from '../../world/things.js';
import { withPart } from '../wallet.js';
import { ANIMALS_PART, animalsOf, gardenOf, thingsOf, withGarden } from '../yard.js';

export const basketFeederChange: PurchaseKind<{ food: string }> = {
  kind: 'basket-feeder',
  parse(args) {
    const { food, ...rest } = args;
    if (typeof food !== 'string' || !getFood(food) || Object.keys(rest).length) return null;
    return { food };
  },
  price(wallet, { food }) {
    const found = getFood(food)!;
    if (!feedingOpen(thingsOf(wallet), found.place)) return { ok: false, reason: 'closed' };
    if (!canFill(animalsOf(wallet), found.place)) return { ok: false, reason: 'full' };
    return inBasket(gardenOf(wallet), found.produce)
      ? { ok: true, price: 0 }
      : { ok: false, reason: 'empty' };
  },
  apply(wallet, { food }) {
    const found = getFood(food)!;
    const garden = gardenOf(wallet);
    const produce = inBasket(garden, found.produce);
    if (!produce || !canFill(animalsOf(wallet), found.place)) return wallet;
    if (!feedingOpen(thingsOf(wallet), found.place)) return wallet;
    return withPart(
      withGarden(wallet, takeFromBasket(garden, produce)),
      ANIMALS_PART,
      fill(animalsOf(wallet), food),
    );
  },
};
