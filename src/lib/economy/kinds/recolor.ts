/**
 * `recolor`: an owned wearable, friend, decoration or home in another of its
 * colours (src/lib/nest/colors.ts), `RECOLOR_PRICE` each change, back to its
 * own colour too. `{ item: 'ladybird', hue: 2 }` (0: its own colour).
 */
import { getItem } from '../../nest/catalogue.js';
import { HUES, hueOf, recolorable } from '../../nest/colors.js';
import { RECOLOR_PRICE } from '../numbers.js';
import type { PurchaseKind } from '../purchase.js';

export const recolorPurchase: PurchaseKind<{ item: string; hue: number }> = {
  kind: 'recolor',
  parse(args) {
    const { item, hue, ...rest } = args;
    if (typeof item !== 'string' || Object.keys(rest).length) return null;
    if (typeof hue !== 'number' || !Number.isInteger(hue) || hue < 0 || hue >= HUES.length)
      return null;
    return recolorable(getItem(item)) ? { item, hue } : null;
  },
  price(wallet, { item, hue }) {
    if (!wallet.nest.owned.includes(item)) return { ok: false, reason: 'not-owned' };
    if (hueOf(wallet.nest, item) === hue) return { ok: false, reason: 'same' };
    return { ok: true, price: RECOLOR_PRICE };
  },
  apply(wallet, { item, hue }) {
    const colors = { ...wallet.nest.colors };
    if (hue === 0) delete colors[item];
    else colors[item] = hue;
    return { ...wallet, nest: { ...wallet.nest, colors } };
  },
};
