/**
 * Every way to spend acorns, by its `kind` (the pipeline: purchase.ts). A new
 * one is a file in kinds/ exporting a `PurchaseKind` and one line here; the
 * API, the browser, the ledger and `user:rebuild` take it from this list.
 * F6b adds `seed`, `feeder` and `gift` this way.
 */
import { foodPurchase } from './kinds/food.js';
import { itemPurchase } from './kinds/item.js';
import { recolorPurchase } from './kinds/recolor.js';
import { spellPurchase } from './kinds/spell.js';
import type { PurchaseKind } from './purchase.js';

export const PURCHASES: Readonly<Record<string, PurchaseKind<unknown>>> = {
  [itemPurchase.kind]: itemPurchase,
  [foodPurchase.kind]: foodPurchase,
  [recolorPurchase.kind]: recolorPurchase,
  [spellPurchase.kind]: spellPurchase,
};
