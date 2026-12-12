import { describe, expect, it } from 'vitest';
import { SUBJECT_SETTINGS } from '#lib/curriculum/settings.js';
import {
  boxWidth,
  CANVAS,
  boxWidths,
  dotPicture,
  placeDots,
  splitWidths,
  type Dot,
  type Rect,
} from './dots.js';

const MAX = SUBJECT_SETTINGS.math.settings['learn-max'].max;
const range = (lo: number, hi: number) => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);

/** Every a + b and a − b the game can ask (numbers in 1..MAX). */
const ADDITIONS = range(1, MAX - 1).flatMap((a) => range(1, MAX - a).map((b) => [a, b] as const));
const SUBTRACTIONS = range(2, MAX).flatMap((a) => range(1, a - 1).map((b) => [a, b] as const));

const inside = (dot: Dot, box: Rect) =>
  dot.cx - dot.r >= box.x &&
  dot.cx + dot.r <= box.x + box.w &&
  dot.cy - dot.r >= box.y &&
  dot.cy + dot.r <= box.y + box.h;

const overlap = (p: Dot, q: Dot) => Math.hypot(p.cx - q.cx, p.cy - q.cy) < p.r + q.r;

function noOverlaps(dots: Dot[]): boolean {
  return dots.every((p, i) => dots.slice(i + 1).every((q) => !overlap(p, q)));
}

describe('placeDots', () => {
  const box = { x: 10, y: 10, w: 240, h: 240 };

  it('fills columns of five from the top', () => {
    const dots = placeDots(7, 0, box, 7);
    expect(new Set(dots.slice(0, 5).map((d) => d.cx)).size).toBe(1);
    expect(dots[5].cx).toBeGreaterThan(dots[0].cx);
    expect(dots[5].cy).toBe(dots[0].cy);
    expect(dots.slice(0, 5).map((d) => d.cy)).toEqual(
      [...dots.slice(0, 5).map((d) => d.cy)].sort((p, q) => p - q),
    );
  });

  it('continues the grid of `total` from `offset`', () => {
    const all = placeDots(9, 0, box, 9);
    expect([...placeDots(6, 0, box, 9), ...placeDots(3, 6, box, 9)]).toEqual(all);
  });

  it('centres the grid across the box', () => {
    const dots = placeDots(10, 0, box, 10);
    const left = Math.min(...dots.map((d) => d.cx - d.r)) - box.x;
    const right = box.x + box.w - Math.max(...dots.map((d) => d.cx + d.r));
    expect(left).toBeCloseTo(right);
  });

  it('places nothing for no dots', () => {
    expect(placeDots(0, 0, box, 5)).toEqual([]);
  });
});

describe('splitWidths', () => {
  it('splits by the counts when both boxes fit', () => {
    expect(splitWidths(5, 5, 232)).toEqual([116, 116]);
  });

  it('widens a box that would clip its dots', () => {
    const [wA, wB] = splitWidths(1, 9, 232);
    expect(wA).toBe(boxWidth(1));
    expect(wA + wB).toBe(232);
  });

  it('keeps the narrower box whole when both cannot fit', () => {
    const [wA, wB] = splitWidths(16, 4, 232);
    expect(boxWidth(16) + boxWidth(4)).toBeGreaterThan(232);
    expect(wB).toBe(boxWidth(4));
    expect(wA + wB).toBe(232);
  });

  it('gives the first box its width on a tie when both cannot fit', () => {
    const [wA, wB] = splitWidths(16, 16, 232);
    expect(2 * boxWidth(16)).toBeGreaterThan(232);
    expect(boxWidth(16)).toBeGreaterThan(116);
    expect(wA).toBe(boxWidth(16));
    expect(wA + wB).toBe(232);
  });
});

describe('boxWidths', () => {
  it('gives two equal boxes whenever both counts fit in half', () => {
    for (const [a, b] of [
      [3, 4],
      [7, 2],
      [10, 10],
      [1, 9],
    ])
      expect(boxWidths(a, b, 232)).toEqual([116, 116]);
  });

  it('splits by the counts when a box would clip at half', () => {
    expect(boxWidths(15, 1, 232)).toEqual(splitWidths(15, 1, 232));
  });
});

describe('dotPicture', () => {
  it('a + b: a box per operand with its dots, side by side', () => {
    for (const [a, b] of ADDITIONS) additionPicture(a, b);
  });

  function additionPicture(a: number, b: number) {
    const { frame, boxes } = dotPicture('addition', a, b);
    expect(frame.x + frame.w).toBeLessThanOrEqual(CANVAS);
    expect(boxes.map((box) => box.operand)).toEqual(['a', 'b']);
    const [boxA, boxB] = boxes;
    expect(boxA.dots).toHaveLength(a);
    expect(boxB.dots).toHaveLength(b);
    expect(boxA.crossed).toEqual([]);
    expect(boxB.crossed).toEqual([]);
    expect(boxA.x + boxA.w).toBeLessThan(boxB.x);
    expect(boxB.x + boxB.w).toBeLessThanOrEqual(frame.x + frame.w);
    // A box clips its dots only when the two cannot both fit; the narrower one never does.
    const narrower = boxWidth(a) <= boxWidth(b) ? boxA : boxB;
    expect(narrower.dots.every((dot) => inside(dot, narrower))).toBe(true);
    if (boxWidth(a) + boxWidth(b) <= boxA.w + boxB.w) {
      for (const box of boxes) expect(box.dots.every((dot) => inside(dot, box))).toBe(true);
    }
    for (const box of boxes) expect(noOverlaps(box.dots)).toBe(true);
  }

  it('a − b: one box, the last b dots crossed out', () => {
    for (const [a, b] of SUBTRACTIONS) subtractionPicture(a, b);
  });

  function subtractionPicture(a: number, b: number) {
    const { boxes } = dotPicture('subtraction', a, b);
    expect(boxes).toHaveLength(1);
    const [box] = boxes;
    expect(box.operand).toBe('a');
    expect(box.dots).toHaveLength(a - b);
    expect(box.crossed).toHaveLength(b);
    const all = [...box.dots, ...box.crossed];
    expect(all).toEqual(placeDots(a, 0, box, a));
    expect(all.every((dot) => inside(dot, box))).toBe(true);
    expect(noOverlaps(all)).toBe(true);
  }
});
