/**
 * `harvest` (free, F6b, "Garden v2"): the produce of the plant covering a
 * cell picked into the basket (at most 10 of a kind; what does not fit stays
 * on the plant; a one-cell plant is picked whole, owner 2026-12-14). Rides with the results batch (`changes.ts`).
 * `{ area: 'flowerbed', col: 0, row: 1 }`.
 */
import { basketRoom, harvestYield, harvest, plantAt, weeded } from '../../garden/garden.js';
import { getSeed } from '../../garden/seeds.js';
import type { PurchaseKind } from '../purchase.js';
import { gardenOf, withGarden } from '../yard.js';
import { parseCell } from '../garden-args.js';

export const harvestChange: PurchaseKind<{ area: string; col: number; row: number }> = {
  kind: 'harvest',
  parse: parseCell,
  price(wallet, { area, col, row }) {
    const garden = gardenOf(wallet);
    const a = garden.areas[area];
    const plant = a ? a.plants[plantAt(a, col, row)] : undefined;
    const produce = plant && getSeed(plant.seed)?.produce;
    if (!plant || !produce || harvestYield(plant) === 0) return { ok: false, reason: 'empty' };
    if (weeded(garden, area, plant)) return { ok: false, reason: 'weed' };
    return basketRoom(garden, produce) > 0 ? { ok: true, price: 0 } : { ok: false, reason: 'full' };
  },
  apply(wallet, { area, col, row }) {
    return withGarden(wallet, harvest(gardenOf(wallet), area, col, row));
  },
};
