/**
 * `pour` (free, the owl's world): one drop from the can on the plant
 * covering a cell, the child's choice (carrying the can, or a tap on the
 * plant); refused when the can is empty or the plant is grown. Rides with
 * the results batch (`changes.ts`). `{ area: 'flowerbed', col: 0, row: 1 }`.
 */
import { canPour, pour } from '../../garden/garden.js';
import type { PurchaseKind } from '../purchase.js';
import { gardenOf, withGarden } from '../yard.js';
import { parseCell } from '../garden-args.js';

export const pourChange: PurchaseKind<{ area: string; col: number; row: number }> = {
  kind: 'pour',
  parse: parseCell,
  price(wallet, { area, col, row }) {
    const can = canPour(gardenOf(wallet), area, col, row);
    return can.ok ? { ok: true, price: 0 } : { ok: false, reason: can.reason };
  },
  apply(wallet, { area, col, row }) {
    return withGarden(wallet, pour(gardenOf(wallet), area, col, row));
  },
};
