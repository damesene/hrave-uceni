/**
 * `remove-plant` (free, F6b): the plant covering a cell pulled out, after
 * the child confirmed ("Vytrhnout jabloň? Semínko se nevrátí."). Rides with
 * the results batch (`changes.ts`). `{ area: 'flowerbed', col: 0, row: 0 }`.
 */
import { plantAt, removePlant } from '../../garden/garden.js';
import type { PurchaseKind } from '../purchase.js';
import { gardenOf, withGarden } from '../yard.js';
import { parseCell } from '../garden-args.js';

export const removePlantChange: PurchaseKind<{ area: string; col: number; row: number }> = {
  kind: 'remove-plant',
  parse: parseCell,
  price(wallet, { area, col, row }) {
    const a = gardenOf(wallet).areas[area];
    return a && plantAt(a, col, row) >= 0 ? { ok: true, price: 0 } : { ok: false, reason: 'empty' };
  },
  apply(wallet, { area, col, row }) {
    return withGarden(wallet, removePlant(gardenOf(wallet), area, col, row));
  },
};
