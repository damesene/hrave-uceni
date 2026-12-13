/**
 * `harvest` (free, F6b): a plant's fruit picked into the basket of the
 * garden of the grade it was made in. Rides with the results batch (`changes.ts`).
 * `{ plot: 1 }`.
 */
import { harvest, harvestYield } from '../../garden/garden.js';
import { GARDEN } from '../numbers.js';
import type { PurchaseKind } from '../purchase.js';
import { gardenOf, withGarden } from '../yard.js';

export const harvestChange: PurchaseKind<{ plot: number }> = {
  kind: 'harvest',
  parse(args) {
    const { plot, ...rest } = args;
    const ok = typeof plot === 'number' && Number.isInteger(plot) && plot >= 0;
    return ok && plot < GARDEN.maxPlots && !Object.keys(rest).length ? { plot } : null;
  },
  price(wallet, { plot }, ctx) {
    const plant = gardenOf(wallet, ctx.grade).plots[plot];
    return plant && harvestYield(plant) > 0
      ? { ok: true, price: 0 }
      : { ok: false, reason: 'empty' };
  },
  apply(wallet, { plot }, ctx) {
    return withGarden(wallet, ctx.grade, harvest(gardenOf(wallet, ctx.grade), plot));
  },
};
