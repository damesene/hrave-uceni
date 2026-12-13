/**
 * `seed`: a seed sown in an open area of the garden ("Garden v2"), only in
 * its own area, where its shape fits (a flower a cell, a bush a column, a
 * tree 2 × 2), its price by kind (`SEED_PRICE`). `{ seed: 'cherry', area:
 * 'flowerbed', col: 0, row: 0 }` (the plant's top left cell).
 */
import { fits, hasArea, plant } from '../../garden/garden.js';
import { getSeed, SEED_PRICE } from '../../garden/seeds.js';
import { unlocked } from '../../nest/catalogue.js';
import { SEED_UNLOCKS } from '../numbers.js';
import type { PurchaseKind } from '../purchase.js';
import { gardenOf, withGarden } from '../yard.js';
import { parseCell } from '../garden-args.js';

export const seedPurchase: PurchaseKind<{ seed: string; area: string; col: number; row: number }> =
  {
    kind: 'seed',
    // Only a seed that waits for learning reads the progress.
    stats: Object.keys(SEED_UNLOCKS).length > 0,
    parse(args) {
      const { seed, ...cell } = args;
      const at = parseCell(cell);
      if (typeof seed !== 'string' || !getSeed(seed)?.area || !at) return null;
      return { seed, ...at };
    },
    price(wallet, { seed, area, col, row }, ctx) {
      const found = getSeed(seed)!;
      const garden = gardenOf(wallet);
      if (!hasArea(garden, area)) return { ok: false, reason: 'locked' };
      if (found.area !== area) return { ok: false, reason: 'area' };
      if (found.unlock.kind !== 'none' && !unlocked(found.unlock, ctx.stats()))
        return { ok: false, reason: 'locked' };
      if (!fits(garden, area, seed, col, row)) return { ok: false, reason: 'plot' };
      return { ok: true, price: SEED_PRICE[found.kind] };
    },
    apply(wallet, { seed, area, col, row }) {
      return withGarden(wallet, plant(gardenOf(wallet), area, seed, col, row));
    },
  };
