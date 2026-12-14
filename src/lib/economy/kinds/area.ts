/**
 * `area`: a further garden area opened ("Garden v2"): the first area
 * (Záhonek) opens free with the first game in any grade (`tickYard`); another once a page of
 * its grade's album is complete (`AREA_TERMS`; checked where the album is
 * known, `PurchaseContext.album`), for 20 acorns. `{ area: 'meadow' }`.
 */
import { hasArea, openArea } from '../../garden/garden.js';
import { AREAS, isAreaId, type AreaId } from '../../garden/seeds.js';
import { albumUnlocked } from '../../garden/unlocks.js';
import { AREA_TERMS } from '../numbers.js';
import type { PurchaseKind } from '../purchase.js';
import { gardenOf, withGarden } from '../yard.js';

export const areaPurchase: PurchaseKind<{ area: AreaId }> = {
  kind: 'area',
  parse(args) {
    const { area, ...rest } = args;
    return isAreaId(area) && !Object.keys(rest).length ? { area } : null;
  },
  price(wallet, { area }, ctx) {
    const garden = gardenOf(wallet);
    if (hasArea(garden, area)) return { ok: false, reason: 'owned' };
    // No area yet: the first comes free with a game.
    if (Object.keys(garden.areas).length === 0) return { ok: false, reason: 'locked' };
    const album = ctx.album?.(AREAS[area].grade);
    if (album && !albumUnlocked(AREA_TERMS.unlock, album)) return { ok: false, reason: 'locked' };
    return { ok: true, price: AREA_TERMS.price };
  },
  apply(wallet, { area }) {
    return withGarden(wallet, openArea(gardenOf(wallet), area));
  },
};
