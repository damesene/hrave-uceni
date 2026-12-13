/**
 * `gift`: the open friend's wish fulfilled (F6b), its price from
 * `GIFT_PRICES`: joy that local day and an album sticker. `{ wish: 'snail-lettuce' }`.
 */
import { fulfil, getWish } from '../../nest/wishes.js';
import type { PurchaseKind } from '../purchase.js';
import { WISHES, wishesOf } from '../yard.js';
import { withPart } from '../wallet.js';

export const giftPurchase: PurchaseKind<{ wish: string }> = {
  kind: 'gift',
  parse(args) {
    const { wish, ...rest } = args;
    if (typeof wish !== 'string' || !getWish(wish) || Object.keys(rest).length) return null;
    return { wish };
  },
  price(wallet, { wish }) {
    if (wishesOf(wallet).open?.id !== wish) return { ok: false, reason: 'no-wish' };
    return { ok: true, price: getWish(wish)!.gift.price };
  },
  apply(wallet, { wish }, ctx) {
    const wishes = wishesOf(wallet);
    return wishes.open?.id === wish ? withPart(wallet, WISHES, fulfil(wishes, ctx.day)) : wallet;
  },
};
