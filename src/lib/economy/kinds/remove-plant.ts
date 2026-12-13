/**
 * `remove-plant` (free, F6b): a plant pulled out of the account grade's
 * garden, after the page's confirm ("Vytrhnout jabloň? Semínko se
 * nevrátí."): the seed is gone. Rides with the results batch (`changes.ts`).
 * `{ plot: 2 }`.
 */
import { removePlant } from '../../garden/garden.js';
import { GARDEN } from '../numbers.js';
import type { PurchaseKind } from '../purchase.js';
import { gardenOf, withGarden } from '../yard.js';

export const removePlantChange: PurchaseKind<{ plot: number }> = {
  kind: 'remove-plant',
  parse(args) {
    const { plot, ...rest } = args;
    const ok = typeof plot === 'number' && Number.isInteger(plot) && plot >= 0;
    return ok && plot < GARDEN.maxPlots && !Object.keys(rest).length ? { plot } : null;
  },
  price(wallet, { plot }, ctx) {
    return gardenOf(wallet, ctx.grade).plots[plot]
      ? { ok: true, price: 0 }
      : { ok: false, reason: 'empty' };
  },
  apply(wallet, { plot }, ctx) {
    return withGarden(wallet, ctx.grade, removePlant(gardenOf(wallet, ctx.grade), plot));
  },
};
