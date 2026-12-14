/**
 * Every way to spend acorns, by its `kind` (the pipeline: purchase.ts). A new
 * one is a file in kinds/ exporting a `PurchaseKind` and one line here; the
 * API, the browser, the ledger and `user:rebuild` take it from this list.
 * Free changes (moving a plant, picking fruit, food from the basket) are
 * kinds too, but ride with the results batch: `FREE_CHANGES` in changes.ts.
 * Food is never bought (owner, 2026-12-14): it is grown in the garden.
 */
import { areaPurchase } from './kinds/area.js';
import { buildPurchase } from './kinds/build.js';
import { columnPurchase } from './kinds/column.js';
import { itemPurchase } from './kinds/item.js';
import { recolorPurchase } from './kinds/recolor.js';
import { seedPurchase } from './kinds/seed.js';
import { spellPurchase } from './kinds/spell.js';
import type { PurchaseKind } from './purchase.js';

export const PURCHASES: Readonly<Record<string, PurchaseKind<unknown>>> = {
  [itemPurchase.kind]: itemPurchase,
  [recolorPurchase.kind]: recolorPurchase,
  [spellPurchase.kind]: spellPurchase,
  [seedPurchase.kind]: seedPurchase,
  [areaPurchase.kind]: areaPurchase,
  [columnPurchase.kind]: columnPurchase,
  [buildPurchase.kind]: buildPurchase,
};
