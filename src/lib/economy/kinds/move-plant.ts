/**
 * `move-plant` (free, F6b): the plant covering a cell moved to the block of
 * its shape whose top left cell is (toCol, toRow) of the same area; what grows
 * there swaps into its old block, or the others make room (`moveTarget` in
 * garden.ts, the one rule: the args name only the plant and its block, the
 * others' moves follow from it the same way everywhere).
 * Rides with the results batch (`changes.ts`).
 * `{ area: 'flowerbed', col: 0, row: 0, toCol: 1, toRow: 1 }`.
 */
import { canMove, movePlant } from '../../garden/garden.js';
import type { PurchaseKind } from '../purchase.js';
import { gardenOf, withGarden } from '../yard.js';
import { isCol, isRow, parseCell } from '../garden-args.js';

type Move = { area: string; col: number; row: number; toCol: number; toRow: number };

export const movePlantChange: PurchaseKind<Move> = {
  kind: 'move-plant',
  parse(args) {
    const { toCol, toRow, ...cell } = args;
    const at = parseCell(cell);
    return at && isCol(toCol) && isRow(toRow) ? { ...at, toCol, toRow } : null;
  },
  price(wallet, m) {
    return canMove(gardenOf(wallet), m.area, m.col, m.row, m.toCol, m.toRow)
      ? { ok: true, price: 0 }
      : { ok: false, reason: 'empty' };
  },
  apply(wallet, m) {
    return withGarden(wallet, movePlant(gardenOf(wallet), m.area, m.col, m.row, m.toCol, m.toRow));
  },
};
