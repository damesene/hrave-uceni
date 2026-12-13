/**
 * `feeder`: food in the empty feeder (F6b), its price and unlock from
 * `FEEDER_TERMS`; its visitor comes with the next game finished
 * (`tickYard`). `{ food: 'apple' }`.
 */
import { unlocked } from '../../nest/catalogue.js';
import { canFill, fill, getFeederFood } from '../../nest/feeder.js';
import type { PurchaseKind } from '../purchase.js';
import { FEEDER, feederOf } from '../yard.js';
import { withPart } from '../wallet.js';

export const feederPurchase: PurchaseKind<{ food: string }> = {
  kind: 'feeder',
  stats: true,
  parse(args) {
    const { food, ...rest } = args;
    if (typeof food !== 'string' || !getFeederFood(food) || Object.keys(rest).length) return null;
    return { food };
  },
  price(wallet, { food }, ctx) {
    const found = getFeederFood(food)!;
    if (!unlocked(found.unlock, ctx.stats())) return { ok: false, reason: 'locked' };
    if (!canFill(feederOf(wallet))) return { ok: false, reason: 'full' };
    return { ok: true, price: found.price };
  },
  apply(wallet, { food }) {
    return withPart(wallet, FEEDER, fill(feederOf(wallet), food));
  },
};
