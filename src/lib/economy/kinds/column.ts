/**
 * `column`: one more bed column in an open area ("Garden v2"), the next in
 * order (2nd to 6th), its price and album rule from `COLUMN_TERMS` (checked
 * where the album is known, `PurchaseContext.album`). `{ area: 'flowerbed' }`.
 */
import { addColumn } from '../../garden/garden.js';
import { AREAS, isAreaId, type AreaId } from '../../garden/seeds.js';
import { albumUnlocked, nextColumn } from '../../garden/unlocks.js';
import type { PurchaseKind } from '../purchase.js';
import { gardenOf, withGarden } from '../yard.js';

export const columnPurchase: PurchaseKind<{ area: AreaId }> = {
  kind: 'column',
  parse(args) {
    const { area, ...rest } = args;
    return isAreaId(area) && !Object.keys(rest).length ? { area } : null;
  },
  price(wallet, { area }, ctx) {
    const open = gardenOf(wallet).areas[area];
    if (!open) return { ok: false, reason: 'locked' };
    const next = nextColumn(open.columns);
    if (!next) return { ok: false, reason: 'full' };
    const album = ctx.album?.(AREAS[area].grade);
    if (album && !albumUnlocked(next.unlock, album)) return { ok: false, reason: 'locked' };
    return { ok: true, price: next.price };
  },
  apply(wallet, { area }) {
    return withGarden(wallet, addColumn(gardenOf(wallet), area));
  },
};
