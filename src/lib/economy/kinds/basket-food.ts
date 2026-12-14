/**
 * `basket-food` (free, owner 2026-12-14): one produce from the basket as
 * food, the one food path for the owl and every animal (food is only grown,
 * never bought). `to` is `owl` (she eats it, a meal of its size, `feed` in
 * food.ts) or a feeding place that stands and is empty, whose food the
 * produce is (`foodFor`: the food that brings its animal after the next
 * game). Rides with the results batch (`changes.ts`).
 * `{ produce: 'carrot', to: 'owl' }`, `{ produce: 'currant', to: 'bird-feeder' }`.
 */
import { takeFromBasket } from '../../garden/garden.js';
import { isProduce } from '../../garden/seeds.js';
import { canFill, fill, foodFor, isFeedingPlace, type FeedingPlaceId } from '../../nest/animals.js';
import { feed, owlEats } from '../../nest/food.js';
import { feedingOpen } from '../../world/things.js';
import type { PurchaseKind } from '../purchase.js';
import { withPart, type WalletFile } from '../wallet.js';
import { ANIMALS_PART, animalsOf, gardenOf, thingsOf, withGarden } from '../yard.js';

export interface BasketFood {
  produce: string;
  to: 'owl' | FeedingPlaceId;
}

/** Why the food cannot go there now, or null: one rule for the owl and every place. */
export function basketFoodRefusal(
  wallet: WalletFile,
  { produce, to }: BasketFood,
): 'empty' | 'closed' | 'full' | null {
  if (to !== 'owl') {
    if (!feedingOpen(thingsOf(wallet), to)) return 'closed';
    if (!canFill(animalsOf(wallet), to)) return 'full';
  }
  return gardenOf(wallet).basket[produce] ? null : 'empty';
}

export const basketFoodChange: PurchaseKind<BasketFood> = {
  kind: 'basket-food',
  parse(args) {
    const { produce, to, ...rest } = args;
    if (Object.keys(rest).length || !isProduce(produce)) return null;
    if (to === 'owl') return owlEats(produce) ? { produce, to } : null;
    return isFeedingPlace(to) && foodFor(to, produce) ? { produce, to } : null;
  },
  price(wallet, args) {
    const reason = basketFoodRefusal(wallet, args);
    return reason ? { ok: false, reason } : { ok: true, price: 0 };
  },
  apply(wallet, args, ctx) {
    if (basketFoodRefusal(wallet, args)) return wallet;
    const taken = withGarden(wallet, takeFromBasket(gardenOf(wallet), args.produce));
    if (args.to === 'owl') return { ...taken, nest: feed(wallet.nest, args.produce, ctx.now) };
    const food = foodFor(args.to, args.produce)!;
    return withPart(taken, ANIMALS_PART, fill(animalsOf(wallet), food.id));
  },
};
