/**
 * `item`: buying a thing from the catalogue (not food: `food.ts`). It is
 * owned for ever and put on or in the nest at once (a trick plays on the
 * page). `{ item: 'beanie' }`.
 */
import { getItem } from '../../nest/catalogue.js';
import { canBuy, buy, use } from '../../nest/state.js';
import type { PurchaseKind } from '../purchase.js';

export const itemPurchase: PurchaseKind<{ item: string }> = {
  kind: 'item',
  stats: true,
  parse(args) {
    const { item, ...rest } = args;
    if (typeof item !== 'string' || Object.keys(rest).length) return null;
    const found = getItem(item);
    return found && found.category !== 'food' ? { item } : null;
  },
  price(wallet, { item }, ctx) {
    // The balance is the pipeline's: here only owned, locked or needing another first.
    const check = canBuy(wallet.nest, getItem(item), Number.MAX_SAFE_INTEGER, ctx.stats());
    return check.ok ? { ok: true, price: getItem(item)!.price } : check;
  },
  apply(wallet, { item }, ctx) {
    const bought = buy(wallet.nest, item, Number.MAX_SAFE_INTEGER, ctx.stats(), ctx.now);
    // Rebuilding replays without checks: own it even if the rules changed since.
    const owned = bought.ok
      ? bought.state
      : wallet.nest.owned.includes(item)
        ? wallet.nest
        : { ...wallet.nest, owned: [...wallet.nest.owned, item] };
    const used = use(owned, item);
    return { ...wallet, nest: used.ok ? used.state : owned };
  },
};
