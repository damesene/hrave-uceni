import type { ArithmeticKind } from './arithmetic.js';

/**
 * Geometry of the dot picture under an arithmetic problem: a square canvas
 * with one box of dots per operand (addition) or one box whose last dots are
 * crossed out (subtraction). Dots fill each box column by column, five to a
 * column, so a child can count them in fives.
 */

/** Side of the square canvas (SVG user units). */
export const CANVAS = 260;
/** Padding between the canvas edge and the boxes. */
const PAD = 10;
/** Gap between the two boxes of an addition. */
const BOX_GAP = 8;
/** Padding inside a box, around its dots. */
const BOX_PAD = 8;
/** Gap between neighbouring dots. */
const DOT_GAP = 4;
/** Dots in one column. */
const ROWS = 5;

/** Cell of one dot: five rows fill the box height exactly (41.6). */
const CELL = (CANVAS - PAD * 2 - BOX_PAD * 2 - DOT_GAP * (ROWS - 1)) / ROWS;
/** A dot leaves a little air inside its cell. */
const RADIUS = (CELL / 2) * 0.84;

const INNER = CANVAS - PAD * 2;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Dot {
  cx: number;
  cy: number;
  r: number;
}

export interface DotBox extends Rect {
  /** The operand the box shows, which sets its colour. */
  operand: 'a' | 'b';
  dots: Dot[];
  /** Dots taken away (subtraction), drawn crossed out after `dots`. */
  crossed: Dot[];
}

export interface DotPicture {
  /** The outer frame, half the padding inside the canvas. */
  frame: Rect;
  boxes: DotBox[];
}

/** Width a box needs to show n dots without clipping. */
export function boxWidth(n: number): number {
  const cols = Math.ceil(n / ROWS);
  return cols * CELL + Math.max(0, cols - 1) * DOT_GAP + BOX_PAD * 2;
}

/**
 * Splits `width` between two boxes of na and nb dots in proportion to the
 * counts, widening a box that would clip its dots. When both cannot fit, the
 * narrower box gets its width and the wider one is clipped.
 */
export function splitWidths(na: number, nb: number, width: number): [number, number] {
  const minA = boxWidth(na);
  const minB = boxWidth(nb);
  let wA = Math.round((na / (na + nb)) * width);
  let wB = width - wA;
  const bothFit = minA + minB <= width;
  if (wA < minA && (bothFit || minA <= minB)) {
    wA = minA;
    wB = width - minA;
  } else if (wB < minB && (bothFit || minB < minA)) {
    wB = minB;
    wA = width - minB;
  }
  return [wA, wB];
}

/**
 * Two boxes of equal width, so the frames do not change between rounds
 * (3 + 4 and 7 + 2 look alike); split by the counts only when a box would
 * clip its dots at half the width.
 */
export function boxWidths(na: number, nb: number, width: number): [number, number] {
  const half = Math.floor(width / 2);
  if (boxWidth(na) <= half && boxWidth(nb) <= width - half) return [half, width - half];
  return splitWidths(na, nb, width);
}

/**
 * Dots at grid positions offset..offset+n-1 of a grid sized for `total` dots,
 * column-major, centred across the box and aligned to its top.
 */
export function placeDots(n: number, offset: number, box: Rect, total: number): Dot[] {
  if (n <= 0) return [];
  const cols = Math.ceil(total / ROWS);
  const gridW = cols * CELL + (cols - 1) * DOT_GAP;
  const sx = box.x + BOX_PAD + (box.w - BOX_PAD * 2 - gridW) / 2;
  const sy = box.y + BOX_PAD;
  return Array.from({ length: n }, (_, k) => {
    const i = offset + k;
    return {
      cx: sx + Math.floor(i / ROWS) * (CELL + DOT_GAP) + CELL / 2,
      cy: sy + (i % ROWS) * (CELL + DOT_GAP) + CELL / 2,
      r: RADIUS,
    };
  });
}

/**
 * The picture of `a + b` (two boxes side by side, of equal width: boxWidths) or
 * `a − b` (one box of a dots, the last b crossed out, so the rest reads as
 * one group).
 */
export function dotPicture(kind: ArithmeticKind, a: number, b: number): DotPicture {
  const frame = { x: PAD / 2, y: PAD / 2, w: CANVAS - PAD, h: CANVAS - PAD };
  if (kind === 'addition') {
    const [wA, wB] = boxWidths(a, b, INNER - BOX_GAP);
    const boxA = { x: PAD, y: PAD, w: wA, h: INNER };
    const boxB = { x: PAD + wA + BOX_GAP, y: PAD, w: wB, h: INNER };
    return {
      frame,
      boxes: [
        { ...boxA, operand: 'a', dots: placeDots(a, 0, boxA, a), crossed: [] },
        { ...boxB, operand: 'b', dots: placeDots(b, 0, boxB, b), crossed: [] },
      ],
    };
  }
  const kept = a - b;
  const box = { x: PAD, y: PAD, w: INNER, h: INNER };
  return {
    frame,
    boxes: [
      {
        ...box,
        operand: 'a',
        dots: placeDots(kept, 0, box, a),
        crossed: placeDots(b, kept, box, a),
      },
    ],
  };
}
