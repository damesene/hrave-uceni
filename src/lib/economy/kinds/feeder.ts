/**
 * `feeder`: food poured at its feeding place (`animals.ts`), its price and
 * unlock from `FEEDER_TERMS`, only when that place stands (`things.ts`:
 * built, or the bird feeder) and is empty; its animal
 * comes with the next game finished (`tickYard`). `{ food: 'apple' }`.
 */
import { canFill, fill, getFood } from '../../nest/animals.js';
import { unlocked } from '../../nest/catalogue.js';
import type { PurchaseKind } from '../purchase.js';
import { feedingOpen } from '../../world/things.js';
import { withPart } from '../wallet.js';
import { ANIMALS_PART, animalsOf, thingsOf } from '../yard.js';

export const feederPurchase: PurchaseKind<{ food: string }> = {
  kind: 'feeder',
  stats: true,
  parse(args) {
    const { food, ...rest } = args;
    if (typeof food !== 'string' || !getFood(food) || Object.keys(rest).length) return null;
    return { food };
  },
  price(wallet, { food }, ctx) {
    const found = getFood(food)!;
    if (!feedingOpen(thingsOf(wallet), found.place)) return { ok: false, reason: 'closed' };
    if (!unlocked(found.unlock, ctx.stats())) return { ok: false, reason: 'locked' };
    if (!canFill(animalsOf(wallet), found.place)) return { ok: false, reason: 'full' };
    return { ok: true, price: found.price };
  },
  apply(wallet, { food }) {
    return withPart(wallet, ANIMALS_PART, fill(animalsOf(wallet), food));
  },
};
