/**
 * `collect-honey` (free, owner 2026-12-14): the honey waiting in the beehive
 * collected into the basket, as much as there is room for (at most 10 of a
 * kind; what does not fit stays in the hive). Rides with the results batch
 * (`changes.ts`). `{}`.
 */
import { basketRoom, putInBasket } from '../../garden/garden.js';
import { HIVE_PRODUCE, takeHoney } from '../../world/things.js';
import type { PurchaseKind } from '../purchase.js';
import { gardenOf, THINGS_PART, thingsOf, withGarden } from '../yard.js';
import { withPart } from '../wallet.js';

/** How much honey a collection takes now: what the hive holds, as the basket has room. */
export function honeyToCollect(wallet: Parameters<typeof gardenOf>[0]): number {
  return Math.min(thingsOf(wallet).honey, basketRoom(gardenOf(wallet), HIVE_PRODUCE));
}

export const collectHoneyChange: PurchaseKind<Record<string, never>> = {
  kind: 'collect-honey',
  parse(args) {
    return Object.keys(args).length ? null : {};
  },
  price(wallet) {
    if (!thingsOf(wallet).honey) return { ok: false, reason: 'empty' };
    return honeyToCollect(wallet) > 0 ? { ok: true, price: 0 } : { ok: false, reason: 'full' };
  },
  apply(wallet) {
    // The basket's one way in (`putInBasket`), as a plant's harvest.
    const things = thingsOf(wallet);
    const { garden, put } = putInBasket(gardenOf(wallet), HIVE_PRODUCE, things.honey);
    if (put === 0) return wallet;
    return withPart(withGarden(wallet, garden), THINGS_PART, takeHoney(things, put));
  },
};
