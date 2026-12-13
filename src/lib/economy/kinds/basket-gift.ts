/**
 * `basket-gift` (free, "Garden v2"): the open wish fulfilled with produce
 * from the basket when it asks for produce (`Wish.gift.produce`), no acorns;
 * buying the gift (`gift`) stays possible. Rides with the results batch
 * (`changes.ts`). `{ wish: 'hare-carrot' }`.
 */
import { inBasket, takeFromBasket } from '../../garden/garden.js';
import { fulfil, getWish } from '../../nest/wishes.js';
import type { PurchaseKind } from '../purchase.js';
import { withPart } from '../wallet.js';
import { gardenOf, WISHES, wishesOf, withGarden } from '../yard.js';

export const basketGiftChange: PurchaseKind<{ wish: string }> = {
  kind: 'basket-gift',
  parse(args) {
    const { wish, ...rest } = args;
    if (typeof wish !== 'string' || !getWish(wish)?.gift.produce || Object.keys(rest).length)
      return null;
    return { wish };
  },
  price(wallet, { wish }) {
    if (wishesOf(wallet).open?.id !== wish) return { ok: false, reason: 'no-wish' };
    return inBasket(gardenOf(wallet), getWish(wish)!.gift.produce!)
      ? { ok: true, price: 0 }
      : { ok: false, reason: 'empty' };
  },
  apply(wallet, { wish }, ctx) {
    const garden = gardenOf(wallet);
    const produce = inBasket(garden, getWish(wish)!.gift.produce!);
    if (!produce || wishesOf(wallet).open?.id !== wish) return wallet;
    return withPart(
      withGarden(wallet, takeFromBasket(garden, produce)),
      WISHES,
      fulfil(wishesOf(wallet), ctx.day),
    );
  },
};
