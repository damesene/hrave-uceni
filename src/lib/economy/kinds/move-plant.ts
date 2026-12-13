/**
 * `move-plant` (free, F6b): a plant to another plot of the account grade's
 * garden; onto a planted plot the two swap. Rides with the results batch
 * (`changes.ts`). `{ from: 0, to: 4 }`.
 */
import { canMove, movePlant } from '../../garden/garden.js';
import { GARDEN } from '../numbers.js';
import type { PurchaseKind } from '../purchase.js';
import { gardenOf, withGarden } from '../yard.js';

const isPlot = (v: unknown): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < GARDEN.maxPlots;

export const movePlantChange: PurchaseKind<{ from: number; to: number }> = {
  kind: 'move-plant',
  parse(args) {
    const { from, to, ...rest } = args;
    if (!isPlot(from) || !isPlot(to) || from === to || Object.keys(rest).length) return null;
    return { from, to };
  },
  price(wallet, { from, to }, ctx) {
    return canMove(gardenOf(wallet, ctx.grade), from, to)
      ? { ok: true, price: 0 }
      : { ok: false, reason: 'empty' };
  },
  apply(wallet, { from, to }, ctx) {
    return withGarden(wallet, ctx.grade, movePlant(gardenOf(wallet, ctx.grade), from, to));
  },
};
