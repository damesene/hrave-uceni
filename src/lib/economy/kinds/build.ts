/**
 * `build`: a thing set up in the owl's world for acorns ("Postavit", owner
 * 2026-12-14): a feeding place (the nut bowl, the bowl by the fence, the
 * krmelec; the bird feeder stands free from the start) or the beehive (once
 * Louka is open). Its price and unlock from `THING_TERMS`; the rest in
 * `src/lib/world/things.ts`. `{ thing: 'krmelec' }`.
 */
import { unlocked } from '../../nest/catalogue.js';
import { hasArea } from '../../garden/garden.js';
import { build, isBuilt, isThingId, THINGS, type ThingId } from '../../world/things.js';
import type { PurchaseKind } from '../purchase.js';
import { withPart } from '../wallet.js';
import { gardenOf, THINGS_PART, thingsOf } from '../yard.js';

export const buildPurchase: PurchaseKind<{ thing: ThingId }> = {
  kind: 'build',
  stats: true,
  parse(args) {
    const { thing, ...rest } = args;
    return isThingId(thing) && !Object.keys(rest).length ? { thing } : null;
  },
  price(wallet, { thing }, ctx) {
    const found = THINGS[thing];
    if (isBuilt(thingsOf(wallet), thing)) return { ok: false, reason: 'owned' };
    if (found.needs && !hasArea(gardenOf(wallet), found.needs))
      return { ok: false, reason: 'locked' };
    if (!unlocked(found.unlock, ctx.stats())) return { ok: false, reason: 'locked' };
    return { ok: true, price: found.price };
  },
  apply(wallet, { thing }) {
    return withPart(wallet, THINGS_PART, build(thingsOf(wallet), thing));
  },
};
