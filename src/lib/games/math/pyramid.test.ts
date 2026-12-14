import { describe, expect, it } from 'vitest';
import { SUBJECT_SETTINGS } from '#lib/curriculum/settings.js';
import { seededRandom } from '../../../../tests/helpers/random.js';
import {
  cellFact,
  generatePyramid,
  GIVEN_OPTIONS,
  givenCells,
  hasDuplicateLow,
  isValidPyramid,
  minAdditionTop,
  randomPyramid,
  fallbackPyramid,
  buildPyramid,
  checkCells,
  FILL_ORDER,
  firstOpenCell,
  firstWrongCell,
  isSolved,
  newMistakes,
  nextCell,
  openCellCount,
  pyramidResult,
  PYRAMID_ROWS,
  pyramidCells,
  type Op,
  type PyramidCell,
  type PyrType,
} from './pyramid.js';

const KINDS: PyrType[] = ['addition', 'subtraction', 'mixed'];
const { min: LOWEST, max: HIGHEST } = SUBJECT_SETTINGS.math.settings['pyramid-max'];
/** Every maximum the settings allow. */
const MAX_VALUES = Array.from({ length: HIGHEST - LOWEST + 1 }, (_, i) => LOWEST + i);

/** Rows from the base up: [A,B,C,D], [S1,S2,S3], [M1,M2], [T]. */
function rows(values: number[]): number[][] {
  const [T, M1, M2, S1, S2, S3, A, B, C, D] = values;
  return [[A, B, C, D], [S1, S2, S3], [M1, M2], [T]];
}

function apply(op: Op, left: number, right: number): number {
  return op === '+' ? left + right : left - right;
}

describe('hasDuplicateLow', () => {
  it('detects a repeated 0 or 1 in the base', () => {
    expect(hasDuplicateLow(0, 5, 0, 3)).toBe(true);
    expect(hasDuplicateLow(1, 1, 4, 3)).toBe(true);
  });

  it('allows a single 0 and a single 1, and repeats of other numbers', () => {
    expect(hasDuplicateLow(0, 1, 4, 4)).toBe(false);
    expect(hasDuplicateLow(2, 2, 3, 3)).toBe(false);
  });
});

describe('generatePyramid', () => {
  // The random search alone (no fallback to hide its bugs): every result is
  // valid, and it succeeds for nearly every seed, for every maximum × variant × noDuplicates.
  for (const kind of KINDS) {
    for (const noDuplicates of [true, false]) {
      it(`${kind}, noDuplicates ${noDuplicates}: the random search is valid for every maximum`, () => {
        for (const maxNum of MAX_VALUES) {
          let found = 0;
          const seeds = 40;
          for (let seed = 1; seed <= seeds; seed++) {
            const result = randomPyramid(
              kind,
              maxNum,
              noDuplicates,
              seededRandom(seed * 1000 + maxNum),
            );
            if (!result) continue;
            found++;
            const context = `max ${maxNum} seed ${seed}: ${JSON.stringify(result.values)} ${result.ops.join('')}`;
            expect(isValidPyramid(result, kind, maxNum, noDuplicates), context).toBe(true);
          }
          expect(found / seeds, `${kind} max ${maxNum}`).toBeGreaterThanOrEqual(0.9);
        }
      });
    }
  }

  it('checks the rules explicitly on a sample (isValidPyramid itself is trusted above)', () => {
    for (const kind of KINDS) {
      for (const maxNum of [10, 14, 20, 50, 100]) {
        for (let seed = 1; seed <= 50; seed++) {
          const { values, ops } = generatePyramid(kind, maxNum, true, seededRandom(seed));
          const r = rows(values);
          for (let level = 0; level < 3; level++) {
            r[level + 1].forEach((value, i) => {
              expect(value).toBe(apply(ops[level], r[level][i], r[level][i + 1]));
            });
          }
          for (const value of values) {
            expect(Number.isInteger(value) && value >= 0 && value <= maxNum).toBe(true);
          }
          expect(values[0]).toBeGreaterThanOrEqual(1);
          if (kind === 'addition') expect(values[0]).toBeGreaterThanOrEqual(minAdditionTop(maxNum));
          expect(hasDuplicateLow(...(r[0] as [number, number, number, number]))).toBe(false);
        }
      }
    }
  });

  it('falls back to a valid pyramid when the random tries run out', { timeout: 60_000 }, () => {
    // A source stuck at 0 never produces a valid pyramid by chance. Every small
    // maximum, then every tenth: the full search takes some ms per maximum.
    for (const kind of KINDS) {
      for (const maxNum of MAX_VALUES.filter((m) => m <= 20 || m % 10 === 0)) {
        expect(
          randomPyramid(kind, maxNum, true, () => 0),
          `${kind} ${maxNum}`,
        ).toBeNull();
        const result = generatePyramid(kind, maxNum, true, () => 0);
        expect(isValidPyramid(result, kind, maxNum, true), `${kind} ${maxNum}`).toBe(true);
      }
    }
  });

  it('the fallback picks evenly among valid pyramids', () => {
    const counts = new Map<string, number>();
    for (let seed = 1; seed <= 500; seed++) {
      const key = fallbackPyramid('addition', 14, true, seededRandom(seed)).values.join();
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    expect(counts.size).toBeGreaterThan(50);
    expect(Math.max(...counts.values())).toBeLessThan(25);
  });

  it('isValidPyramid rejects each broken rule', () => {
    // base 3 2 1 0 → 5 3 1 → 8 4 → 12 (addition, max 20, min top 5)
    const good = buildPyramid([3, 2, 1, 0], ['+', '+', '+']);
    expect(isValidPyramid(good, 'addition', 20, true)).toBe(true);
    const changed = (i: number, delta: number) => {
      const values = [...good.values] as typeof good.values;
      values[i] += delta;
      return { ...good, values };
    };
    expect(isValidPyramid(changed(4, 1), 'addition', 20, true), 'middle cell').toBe(false);
    expect(isValidPyramid(good, 'addition', 11, true), 'over max').toBe(false);
    expect(isValidPyramid(good, 'addition', 60, true), 'top below minimum').toBe(false);
    expect(isValidPyramid(good, 'mixed', 20, true), 'mixed needs both ops').toBe(false);
    expect(isValidPyramid(good, 'subtraction', 20, true), 'subtraction ops').toBe(false);
    const zeroTop = buildPyramid([1, 1, 1, 1], ['-', '-', '-']);
    expect(zeroTop.values[0]).toBe(0);
    expect(isValidPyramid(zeroTop, 'subtraction', 20, false), 'top 0').toBe(false);
    const negative = buildPyramid([0, 2, 0, 0], ['-', '+', '+']);
    expect(isValidPyramid(negative, 'mixed', 20, false), 'negative cell').toBe(false);
    const dupZero = buildPyramid([4, 0, 0, 5], ['+', '+', '+']);
    expect(isValidPyramid(dupZero, 'addition', 20, true), 'two zeros').toBe(false);
    expect(isValidPyramid(dupZero, 'addition', 20, false)).toBe(true);
  });
});

describe('givenCells', () => {
  /**
   * True when a child can fill every cell step by step: some relation always
   * has exactly one unknown cell (no solving of equation systems).
   */
  function solvableStepByStep(given: ReadonlySet<number>): boolean {
    // [result, left, right]: cell = left (op) right, with any op
    const relations = [
      [3, 6, 7],
      [4, 7, 8],
      [5, 8, 9],
      [1, 3, 4],
      [2, 4, 5],
      [0, 1, 2],
    ];
    const known = new Set(given);
    let progress = true;
    while (progress) {
      progress = false;
      for (const cells of relations) {
        const unknown = cells.filter((c) => !known.has(c));
        if (unknown.length === 1) {
          known.add(unknown[0]);
          progress = true;
        }
      }
    }
    return known.size === 10;
  }

  it('every option of every difficulty gives 4 cells and is solvable step by step', () => {
    GIVEN_OPTIONS.forEach((options, difficulty) => {
      for (const option of options) {
        expect(new Set(option).size, `${difficulty}: ${option}`).toBe(4);
        expect(solvableStepByStep(new Set(option)), `${difficulty}: ${option}`).toBe(true);
      }
    });
  });

  it('clamps the difficulty and picks among its options', () => {
    expect([...givenCells(-1, () => 0)]).toEqual([6, 7, 8, 9]);
    expect(givenCells(99, () => 0)).toEqual(new Set(GIVEN_OPTIONS.at(-1)![0]));
    const seen = new Set(
      Array.from({ length: 100 }, (_, s) => [...givenCells(3, seededRandom(s))].join()),
    );
    expect(seen.size).toBe(GIVEN_OPTIONS[3].length);
  });
});

describe('solving', () => {
  // Values 0..9 by index; the base (6-9) is given, as at difficulty 0.
  const fresh = () => pyramidCells([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], new Set([6, 7, 8, 9]));
  const fill = (cells: PyramidCell[], inputs: Record<number, string>) =>
    cells.map((c, i) => (i in inputs ? { ...c, input: inputs[i] } : c));

  it('starts empty with the given cells marked', () => {
    const cells = fresh();
    expect(cells.map((c) => c.given)).toEqual([0, 0, 0, 0, 0, 0, 1, 1, 1, 1].map(Boolean));
    expect(cells.every((c) => c.input === '' && c.status === 'idle')).toBe(true);
    expect(cells.map((c) => c.value)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it('starts at the first open cell in fill order', () => {
    expect(firstOpenCell(fresh())).toBe(3);
    expect(firstOpenCell(pyramidCells(new Array(10).fill(1), new Set([3, 7, 8, 9])))).toBe(6);
    expect(firstOpenCell(pyramidCells(new Array(10).fill(1), new Set(FILL_ORDER)))).toBeNull();
  });

  it('every cell is in one row and in the fill order once', () => {
    expect(PYRAMID_ROWS.flat().toSorted((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(FILL_ORDER.toSorted((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it('while filling, goes to the nearest empty cell, earlier ones first', () => {
    // Fill order of the open cells: 3, 4, 5, 1, 2, 0.
    expect(nextCell(fill(fresh(), { 3: '3' }), 3)).toBe(4);
    expect(nextCell(fill(fresh(), { 3: '3', 1: '1' }), 1)).toBe(5);
    expect(nextCell(fill(fresh(), { 5: '5' }), 5)).toBe(4);
  });

  it('once all are filled, goes to the nearest wrong cell', () => {
    const all = fill(fresh(), { 0: '0', 1: '1', 2: '9', 3: '9', 4: '4', 5: '5' });
    const checked = checkCells(all);
    expect(nextCell(checked, 1)).toBe(3);
    expect(nextCell(checked, 3)).toBe(2);
    expect(
      nextCell(checkCells(fill(fresh(), { 0: '0', 1: '1', 2: '2', 3: '3', 4: '4', 5: '5' })), 0),
    ).toBeNull();
  });

  it('checks filled cells only and finds the first wrong one in fill order', () => {
    const checked = checkCells(fill(fresh(), { 0: '7', 2: '2', 4: 'x' }));
    expect(checked.map((c) => c.status)).toEqual([
      'wrong',
      'idle',
      'correct',
      'idle',
      'wrong',
      'idle',
      'idle',
      'idle',
      'idle',
      'idle',
    ]);
    expect(firstWrongCell(checked)).toBe(4);
    expect(isSolved(checked)).toBe(false);
  });

  it('is solved when every open cell is right', () => {
    const all = fill(fresh(), { 0: '0', 1: '1', 2: '2', 3: '3', 4: '4', 5: '5' });
    expect(isSolved(all)).toBe(false);
    expect(isSolved(checkCells(all))).toBe(true);
    expect(firstWrongCell(checkCells(all))).toBeNull();
  });
});

describe('cellFact', () => {
  const apply = (f: { a: number; op: '+' | '-'; b: number }) =>
    f.op === '+' ? f.a + f.b : f.a - f.b;

  it('every cell is its fact, in every kind of pyramid', () => {
    const pyramids = [
      buildPyramid([1, 2, 3, 4], ['+', '+', '+']),
      buildPyramid([20, 9, 5, 1], ['-', '-', '-']),
      buildPyramid([5, 2, 9, 1], ['+', '-', '+']),
      buildPyramid([9, 2, 3, 1], ['-', '+', '-']),
    ];
    for (const { values, ops } of pyramids)
      for (let i = 0; i < 10; i++)
        expect(apply(cellFact(values, ops, i)), `cell ${i}`).toBe(values[i]);
  });

  it('a cell above the base is the two below it', () => {
    const { values, ops } = buildPyramid([1, 2, 3, 4], ['+', '+', '+']);
    expect(cellFact(values, ops, 3)).toEqual({ a: 1, op: '+', b: 2 });
    expect(cellFact(values, ops, 0)).toEqual({ a: values[1], op: '+', b: values[2] });
  });
});

describe('mistakes and the result', () => {
  const { values } = buildPyramid([1, 2, 3, 4], ['+', '+', '+']);
  /** The base given, the six cells above it to fill. */
  const fresh = () => pyramidCells(values, new Set([6, 7, 8, 9]));
  const fill = (cells: PyramidCell[], inputs: Record<number, number>) =>
    cells.map((c, i) =>
      i in inputs ? { ...c, input: String(inputs[i]), status: 'idle' as const } : c,
    );

  it('counts the cells to fill', () => {
    expect(openCellCount(fresh())).toBe(6);
  });

  it('a check counts each cell it finds wrong', () => {
    const before = fill(fresh(), { 3: 3, 4: 99, 5: 98, 1: 8, 2: 12, 0: 20 });
    const after = checkCells(before);
    expect(newMistakes(before, after)).toBe(2);
  });

  it('a wrong cell left as it is is not counted again', () => {
    const once = checkCells(fill(fresh(), { 3: 3, 4: 99 }));
    expect(newMistakes(once, checkCells(once))).toBe(0);
  });

  it('a corrected cell counts again only when it is wrong again', () => {
    const first = checkCells(fill(fresh(), { 3: 3, 4: 99 }));
    // Fixed: right at the next check, nothing new.
    const fixed = fill(first, { 4: 5 });
    expect(newMistakes(fixed, checkCells(fixed))).toBe(0);
    // Changed but still wrong: one more.
    const again = fill(first, { 4: 7 });
    expect(newMistakes(again, checkCells(again))).toBe(1);
  });

  it('the result: cells minus mistakes of all cells, never below 0, scored as a score game', () => {
    expect(pyramidResult(18, 0)).toEqual({ correct: 18, total: 18, mode: 'score' });
    expect(pyramidResult(18, 3)).toEqual({ correct: 15, total: 18, mode: 'score' });
    expect(pyramidResult(6, 9)).toEqual({ correct: 0, total: 6, mode: 'score' });
  });
});
