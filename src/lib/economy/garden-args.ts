/**
 * The pieces of a garden cell in a kind's arguments, read strictly: an area
 * id and a cell inside the largest bed. Shared by the garden's kinds.
 */
import { GARDEN } from './numbers.js';

const AREA = /^[a-z0-9-]{1,40}$/;

/** An area id as a request names it (an id the data no longer has stays usable for what is in it). */
export const isAreaArg = (v: unknown): v is string => typeof v === 'string' && AREA.test(v);

/** A column of the largest bed. */
export const isCol = (v: unknown): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < GARDEN.maxColumns;

/** A row of the bed. */
export const isRow = (v: unknown): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < GARDEN.rows;

/** `{ area, col, row }` and nothing else, or null. */
export function parseCell(
  args: Readonly<Record<string, unknown>>,
): { area: string; col: number; row: number } | null {
  const { area, col, row, ...rest } = args;
  if (!isAreaArg(area) || !isCol(col) || !isRow(row) || Object.keys(rest).length) return null;
  return { area, col, row };
}
