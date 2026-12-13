/**
 * `food`: the owl eats at once (food.ts), never owned, always for sale.
 * `{ item: 'food-apple' }`.
 */
import { getItem } from '../../nest/catalogue.js';
import { feed } from '../../nest/food.js';
import type { PurchaseKind } from '../purchase.js';

export const foodPurchase: PurchaseKind<{ item: string }> = {
  kind: 'food',
  parse(args) {
    const { item, ...rest } = args;
    if (typeof item !== 'string' || Object.keys(rest).length) return null;
    return getItem(item)?.category === 'food' ? { item } : null;
  },
  price(_wallet, { item }) {
    return { ok: true, price: getItem(item)!.price };
  },
  apply(wallet, { item }, ctx) {
    return { ...wallet, nest: feed(wallet.nest, getItem(item)!, ctx.now) };
  },
};
