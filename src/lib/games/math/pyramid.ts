import { pick, type Random } from '#lib/utils.js';

import type { PYRAMID_KINDS } from '#lib/curriculum/games.js';
import type { GameResult } from '#lib/results.js';

export type PyrType = (typeof PYRAMID_KINDS)[number];
export type Op = '+' | '-';

export interface PyramidResult {
  /** [T, M1, M2, S1, S2, S3, A, B, C, D]: index 0 = top, 6-9 = base */
  values: [number, number, number, number, number, number, number, number, number, number];
  ops: [Op, Op, Op]; // ops[0]=base→row2, ops[1]=row2→row1, ops[2]=row1→top
}

export function hasDuplicateLow(a: number, b: number, c: number, d: number): boolean {
  const base = [a, b, c, d];
  return [0, 1].some((v) => base.filter((x) => x === v).length > 1);
}

const MIX_OPS: [Op, Op, Op][] = [
  ['+', '+', '-'],
  ['+', '-', '+'],
  ['+', '-', '-'],
  ['-', '+', '+'],
  ['-', '+', '-'],
  ['-', '-', '+'],
];

/** The smallest top an addition pyramid may have (no trivially small pyramids). */
export function minAdditionTop(maxNum: number): number {
  return Math.max(4, Math.floor(maxNum * 0.25));
}

/** Builds the rows above a base with the given operations. */
export function buildPyramid(
  base: [number, number, number, number],
  ops: [Op, Op, Op],
): PyramidResult {
  const [A, B, C, D] = base;
  const apply = (op: Op, x: number, y: number) => (op === '+' ? x + y : x - y);
  const S1 = apply(ops[0], A, B);
  const S2 = apply(ops[0], B, C);
  const S3 = apply(ops[0], C, D);
  const M1 = apply(ops[1], S1, S2);
  const M2 = apply(ops[1], S2, S3);
  const T = apply(ops[2], M1, M2);
  return { values: [T, M1, M2, S1, S2, S3, A, B, C, D], ops };
}

/** The rules every generated pyramid follows (the generator's own checks and the tests use it). */
export function isValidPyramid(
  result: PyramidResult,
  kind: PyrType,
  maxNum: number,
  noDuplicates: boolean,
): boolean {
  const { values, ops } = result;
  const [T, , , , , , A, B, C, D] = values;
  const rebuilt = buildPyramid([A, B, C, D], ops).values;
  if (rebuilt.some((v, i) => v !== values[i])) return false;
  if (values.some((v) => !Number.isInteger(v) || v < 0 || v > maxNum) || T < 1) return false;
  if (kind === 'addition' && (ops.join('') !== '+++' || T < minAdditionTop(maxNum))) return false;
  if (kind === 'subtraction' && ops.join('') !== '---') return false;
  if (kind === 'mixed' && !(ops.includes('+') && ops.includes('-'))) return false;
  return !(noDuplicates && hasDuplicateLow(A, B, C, D));
}

/**
 * A valid pyramid found by a systematic search over small bases, for when the
 * random tries run out (rare: a few percent of games at addition up to 14 or
 * 15 without repeated 0/1). It picks evenly among all valid small pyramids
 * (exported for tests).
 */
export function fallbackPyramid(
  kind: PyrType,
  maxNum: number,
  noDuplicates: boolean,
  random: Random,
): PyramidResult {
  const key = `${kind}/${maxNum}/${noDuplicates}`;
  const count = fallbackCounts.get(key) ?? countOf(smallPyramids(kind, maxNum, noDuplicates));
  fallbackCounts.set(key, count);
  if (count === 0) throw new Error(`No ${kind} pyramid up to ${maxNum}`);
  let index = Math.floor(random() * count);
  for (const pyramid of smallPyramids(kind, maxNum, noDuplicates)) {
    if (index-- === 0) return pyramid;
  }
  throw new Error('unreachable');
}

/** How many valid small pyramids each kind/max/noDuplicates has (counted once; the lists would take megabytes). */
const fallbackCounts = new Map<string, number>();

function countOf(items: Iterable<unknown>): number {
  const iterator = items[Symbol.iterator]();
  let n = 0;
  while (!iterator.next().done) n++;
  return n;
}

function* smallPyramids(
  kind: PyrType,
  maxNum: number,
  noDuplicates: boolean,
): Generator<PyramidResult> {
  const opsList: [Op, Op, Op][] =
    kind === 'addition'
      ? [['+', '+', '+']]
      : kind === 'subtraction'
        ? [['-', '-', '-']]
        : (MIX_OPS as [Op, Op, Op][]);
  const span = Math.min(maxNum, 12) + 1;
  const size = span ** 4 * opsList.length;
  for (let n = 0; n < size; n++) {
    let k = n;
    const ops = opsList[k % opsList.length];
    k = Math.floor(k / opsList.length);
    const base: [number, number, number, number] = [
      k % span,
      Math.floor(k / span) % span,
      Math.floor(k / span ** 2) % span,
      Math.floor(k / span ** 3) % span,
    ];
    const candidate = buildPyramid(base, ops);
    if (isValidPyramid(candidate, kind, maxNum, noDuplicates)) yield candidate;
  }
}

/** A valid pyramid: random tries first, the systematic fallback when they run out. */
export function generatePyramid(
  kind: PyrType,
  maxNum: number,
  noDuplicates: boolean,
  random: Random = Math.random,
): PyramidResult {
  return (
    randomPyramid(kind, maxNum, noDuplicates, random) ??
    fallbackPyramid(kind, maxNum, noDuplicates, random)
  );
}

/** The random search; null when its tries run out (exported for tests). */
export function randomPyramid(
  kind: PyrType,
  maxNum: number,
  noDuplicates: boolean,
  random: Random = Math.random,
): PyramidResult | null {
  const rand = (n: number) => Math.floor(random() * (n + 1));
  let A: number, B: number, C: number, D: number;
  let S1: number, S2: number, S3: number, M1: number, M2: number, T: number;
  let ops: [Op, Op, Op];
  let tries = 0;

  if (kind === 'addition') {
    ops = ['+', '+', '+'];
    // Generate outer values (A, D) across the full [0, maxNum] range first,
    // then fit inner values (B, C) into the remaining budget so T ≤ maxNum always.
    // T = A+3B+3C+D; budget for 3(B+C) = maxNum-A-D.
    // 60% of pyramids are zero-free (all base values ≥ 1); 40% allow zeros for variety.
    // Zero-free only when maxNum ≥ 14 (min valid T with no zeros + noDuplicates = 13).
    const requireZeroFree = noDuplicates && maxNum >= 14 && random() < 0.6;
    let valid: boolean;
    do {
      A = rand(maxNum);
      const halfN = Math.floor(maxNum / 2);
      // Force D ≥ 1 (≥ 2 when A is large to avoid double-zero with B,C near 0).
      const minD = A < maxNum ? (A > halfN && maxNum - A >= 2 ? 2 : 1) : 0;
      D = minD + rand(Math.max(0, maxNum - A - minD));
      const budget = maxNum - A - D;
      const maxBC = Math.floor(budget / 3);
      // maxBC ≥ 3: force B,C ≥ 1 (bc ≥ 2 so B=C=1 is one of several bc values).
      // maxBC = 2: bc=2 always → B=C=1 → duplicate 1 → noDuplicates always rejects.
      // So only use the forced path when maxBC ≥ 3.
      if (maxBC >= 3) {
        const bc = 2 + rand(maxBC - 2); // sum ∈ [2, maxBC]
        B = 1 + rand(bc - 2);
        C = bc - B; // both ≥ 1
      } else if (maxBC >= 1) {
        const bc = 1 + rand(maxBC - 1); // sum ∈ [1, maxBC]
        B = rand(bc);
        C = bc - B;
      } else {
        B = 0;
        C = 0;
      }
      S1 = A + B;
      S2 = B + C;
      S3 = C + D;
      M1 = S1 + S2;
      M2 = S2 + S3;
      T = M1 + M2;
      valid = T >= Math.max(4, Math.floor(maxNum * 0.25));
      if (valid && requireZeroFree) valid = A > 0 && B > 0 && C > 0;
      if (valid && noDuplicates) valid = !hasDuplicateLow(A, B, C, D);
      tries++;
    } while (!valid && tries < 300);
  } else if (kind === 'subtraction') {
    ops = ['-', '-', '-'];
    // T=t, M2=m, S3=p, D=d. A=d+t+3m+3p. maxP=maxNum/3 → E[T]=maxNum/6, T up to maxNum/3.
    const maxP = Math.max(1, Math.floor(maxNum / 3));
    let valid: boolean;
    do {
      const t = rand(maxP),
        m = rand(maxP),
        p = rand(maxP),
        d = rand(maxP);
      T = t;
      M1 = t + m;
      M2 = m;
      S3 = p;
      S2 = m + p;
      S1 = t + 2 * m + p;
      D = d;
      C = d + p;
      B = d + m + 2 * p;
      A = d + t + 3 * m + 3 * p;
      valid = T >= 1 && A <= maxNum;
      if (valid && noDuplicates) valid = !hasDuplicateLow(A, B, C, D);
      tries++;
    } while (!valid && tries < 300);
  } else {
    let mixOps: Op[];
    let valid: boolean;
    // For ops[0]='-': differences capped at maxNum/3; A may exceed maxNum but validity rejects it.
    const mxDiff = Math.max(1, Math.floor(maxNum / 3));
    // For ops[0]='+': outer A,D get a larger range (like addition mode)
    // so mixed pyramids also produce interesting large-outer/small-inner patterns.
    const mxOut = Math.max(1, Math.floor(maxNum / 2));
    const mxIn = Math.max(1, Math.floor(maxNum / 6));

    do {
      tries++;
      mixOps = MIX_OPS[Math.floor(random() * MIX_OPS.length)] as Op[];

      if (mixOps[0] === '+') {
        A = rand(mxOut);
        B = rand(mxIn);
        C = rand(mxIn);
        D = rand(mxOut);
        S1 = A + B;
        S2 = B + C;
        S3 = C + D;
      } else {
        const q1 = rand(mxDiff),
          q2 = rand(mxDiff),
          q3 = rand(mxDiff),
          d = rand(mxDiff);
        D = d;
        C = d + q3;
        B = d + q2 + q3;
        A = d + q1 + q2 + q3;
        S1 = q1;
        S2 = q2;
        S3 = q3;
      }

      M1 = mixOps[1] === '+' ? S1 + S2 : S1 - S2;
      M2 = mixOps[1] === '+' ? S2 + S3 : S2 - S3;
      T = mixOps[2] === '+' ? M1 + M2 : M1 - M2;

      valid =
        M1 >= 0 &&
        M2 >= 0 &&
        T >= 1 &&
        A <= maxNum &&
        B <= maxNum &&
        C <= maxNum &&
        D <= maxNum &&
        M1 <= maxNum &&
        M2 <= maxNum &&
        T <= maxNum;
      if (valid && noDuplicates) valid = !hasDuplicateLow(A, B, C, D);
    } while (!valid && tries < 500);

    ops = mixOps as [Op, Op, Op];
  }

  const result: PyramidResult = { values: [T, M1, M2, S1, S2, S3, A, B, C, D], ops };
  return isValidPyramid(result, kind, maxNum, noDuplicates) ? result : null;
}

/**
 * Which cells are given, per difficulty (0 = the whole base). Cell indexes as
 * in `PyramidResult.values`: 0 top, 1-2, 3-5, 6-9 base.
 */
export const GIVEN_OPTIONS: ReadonlyArray<ReadonlyArray<readonly number[]>> = [
  [[6, 7, 8, 9]],
  [
    [3, 7, 8, 9],
    [6, 7, 8, 5],
  ],
  [
    [3, 7, 8, 5],
    [3, 4, 8, 9],
    [6, 7, 4, 5],
  ],
  [
    [3, 4, 5, 6],
    [3, 4, 5, 7],
    [3, 4, 5, 8],
    [3, 4, 5, 9],
  ],
  [
    [1, 5, 7, 8],
    [2, 3, 7, 8],
    [1, 3, 8, 9],
    [2, 4, 6, 9],
  ],
  [
    [0, 1, 4, 8],
    [0, 2, 4, 6],
    [0, 1, 5, 7],
  ],
];

/** The given cells for a difficulty (clamped to the known levels). */
export function givenCells(difficulty: number, random: Random = Math.random): ReadonlySet<number> {
  const level = Math.max(0, Math.min(difficulty, GIVEN_OPTIONS.length - 1));
  return new Set(pick(GIVEN_OPTIONS[level], random));
}

/** A cell while the child solves the pyramid. */
export interface PyramidCell {
  value: number;
  given: boolean;
  /** What the child typed and confirmed ('' while empty). */
  input: string;
  /** Set by checking: right or wrong; idle until checked or after editing. */
  status: 'idle' | 'correct' | 'wrong';
}

/** Cell indexes per row, top first (as in `PyramidResult.values`). */
export const PYRAMID_ROWS: readonly (readonly number[])[] = [[0], [1, 2], [3, 4, 5], [6, 7, 8, 9]];

/** The order the child fills the cells in: the base left to right, then each row up. */
export const FILL_ORDER: readonly number[] = [6, 7, 8, 9, 3, 4, 5, 1, 2, 0];

/** The cells of a new pyramid, all empty except the given ones. */
export function pyramidCells(values: readonly number[], given: ReadonlySet<number>): PyramidCell[] {
  return values.map((value, i) => ({ value, given: given.has(i), input: '', status: 'idle' }));
}

/** The first cell (in fill order) matching `wanted`, or null. */
function firstInFillOrder(
  cells: readonly PyramidCell[],
  wanted: (cell: PyramidCell) => boolean,
): number | null {
  return FILL_ORDER.find((i) => wanted(cells[i])) ?? null;
}

/** The cell the child starts with: the first one not given. */
export function firstOpenCell(cells: readonly PyramidCell[]): number | null {
  return firstInFillOrder(cells, (c) => !c.given);
}

/** The first wrong cell after checking, or null. */
export function firstWrongCell(cells: readonly PyramidCell[]): number | null {
  return firstInFillOrder(cells, (c) => c.status === 'wrong');
}

/**
 * The cell to select after confirming cell `from`: while some cell is empty
 * the nearest empty one, otherwise the nearest wrong one; earlier cells in
 * fill order first, then later ones. Null when there is none.
 */
export function nextCell(cells: readonly PyramidCell[], from: number): number | null {
  const filling = cells.some((c) => !c.given && c.input === '');
  const wanted = (c: PyramidCell) => !c.given && (filling ? c.input === '' : c.status === 'wrong');
  const pos = FILL_ORDER.indexOf(from);
  const before = FILL_ORDER.slice(0, pos)
    .reverse()
    .find((i) => wanted(cells[i]));
  return before ?? FILL_ORDER.slice(pos + 1).find((i) => wanted(cells[i])) ?? null;
}

/** Marks every filled cell right or wrong; empty and given cells stay as they are. */
export function checkCells(cells: readonly PyramidCell[]): PyramidCell[] {
  return cells.map((c) => {
    if (c.given || c.input === '') return c;
    const n = parseInt(c.input, 10);
    const ok = !isNaN(n) && n === c.value;
    return { ...c, status: ok ? 'correct' : 'wrong' };
  });
}

/** Every cell is given or checked right. */
export function isSolved(cells: readonly PyramidCell[]): boolean {
  return cells.every((c) => c.given || c.status === 'correct');
}

/** A math fact as the child works it out (`a op b`), for recording (accounts plan, A9). */
export interface CellFact {
  a: number;
  op: Op;
  b: number;
}

/**
 * The fact a cell is: a cell above the base is its two cells below with the
 * row's operation; a base cell is worked out from the cell above it and its
 * neighbour (the left base cell from the one above it and its right neighbour).
 */
export function cellFact(values: readonly number[], ops: readonly Op[], i: number): CellFact {
  const row = PYRAMID_ROWS.findIndex((r) => r.includes(i));
  const pos = PYRAMID_ROWS[row].indexOf(i);
  if (row < PYRAMID_ROWS.length - 1) {
    const below = PYRAMID_ROWS[row + 1];
    return { a: values[below[pos]], op: ops[2 - row], b: values[below[pos + 1]] };
  }
  const above = PYRAMID_ROWS[row - 1];
  const op = ops[0];
  if (pos === 0) {
    // parent = cell op right
    const parent = values[above[0]];
    const right = values[PYRAMID_ROWS[row][1]];
    return op === '+' ? { a: parent, op: '-', b: right } : { a: parent, op: '+', b: right };
  }
  // parent = left op cell
  const parent = values[above[pos - 1]];
  const left = values[PYRAMID_ROWS[row][pos - 1]];
  return op === '+' ? { a: parent, op: '-', b: left } : { a: left, op: '-', b: parent };
}

/** The cells the child fills in (not given). */
export function openCellCount(cells: readonly PyramidCell[]): number {
  return cells.filter((c) => !c.given).length;
}

/**
 * The mistakes a check found: the cells wrong after it that were not wrong
 * before it. A wrong entry counts once; editing a cell makes it idle again,
 * so the same cell counts again only when it is wrong again at a later check.
 */
export function newMistakes(before: readonly PyramidCell[], after: readonly PyramidCell[]): number {
  return after.filter((c, i) => c.status === 'wrong' && before[i]?.status !== 'wrong').length;
}

/**
 * The game's result, scored like a score game: of all the cells to fill in
 * every pyramid, each mistake takes one away, never below 0. So the medal and
 * the stars follow the accuracy ((cells − mistakes) / cells) with the score
 * tiers (90 % gold, 60 % silver).
 */
export function pyramidResult(cells: number, mistakes: number): GameResult {
  return { correct: Math.max(0, cells - mistakes), total: cells, mode: 'score' };
}
