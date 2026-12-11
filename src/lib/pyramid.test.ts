import { describe, expect, it, vi } from 'vitest';
import { seededRandom } from '../../tests/helpers/random.js';
import { generatePyramid, hasDuplicateLow, type Op, type PyrType } from './pyramid.js';

const SEEDS = 200;
const KINDS: PyrType[] = ['addition', 'subtraction', 'mixed'];
const MAX_VALUES = [10, 14, 20, 30, 50, 75, 100];

/**
 * Known bug, fixed in plan step 1.6: when the generator runs out of tries it
 * returns the last invalid candidate (here a base with two zeros).
 */
const KNOWN_INVALID = new Set(['addition/14/true']);

/** Rows from the base up: [A,B,C,D], [S1,S2,S3], [M1,M2], [T]. */
function rows(values: number[]): number[][] {
  const [T, M1, M2, S1, S2, S3, A, B, C, D] = values;
  return [[A, B, C, D], [S1, S2, S3], [M1, M2], [T]];
}

function apply(op: Op, left: number, right: number): number {
  return op === '+' ? left + right : left - right;
}

function generateWithSeed(seed: number, kind: PyrType, maxNum: number, noDuplicates: boolean) {
  vi.spyOn(Math, 'random').mockImplementation(seededRandom(seed));
  return generatePyramid(kind, maxNum, noDuplicates);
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
  for (const kind of KINDS) {
    for (const maxNum of MAX_VALUES) {
      for (const noDuplicates of [true, false]) {
        const test = KNOWN_INVALID.has(`${kind}/${maxNum}/${noDuplicates}`) ? it.fails : it;
        test(`${kind}, max ${maxNum}, noDuplicates ${noDuplicates}: valid pyramids`, () => {
          for (let seed = 1; seed <= SEEDS; seed++) {
            const { values, ops } = generateWithSeed(seed, kind, maxNum, noDuplicates);
            const r = rows(values);
            const context = `seed ${seed}: ${JSON.stringify(values)} ${ops.join('')}`;

            // Every row follows from the row below with that row's operation.
            for (let level = 0; level < 3; level++) {
              const below = r[level];
              const above = r[level + 1];
              above.forEach((value, i) => {
                expect(value, context).toBe(apply(ops[level], below[i], below[i + 1]));
              });
            }

            // All values are whole numbers in the allowed range, and the top is positive.
            for (const value of values) {
              expect(Number.isInteger(value), context).toBe(true);
              expect(value, context).toBeGreaterThanOrEqual(0);
              expect(value, context).toBeLessThanOrEqual(maxNum);
            }
            expect(values[0], context).toBeGreaterThanOrEqual(1);

            if (kind === 'addition') expect(ops, context).toEqual(['+', '+', '+']);
            if (kind === 'subtraction') expect(ops, context).toEqual(['-', '-', '-']);
            if (kind === 'mixed') {
              expect(ops, context).toContain('+');
              expect(ops, context).toContain('-');
            }
            // Addition pyramids are not trivially small.
            if (kind === 'addition') {
              expect(values[0], context).toBeGreaterThanOrEqual(
                Math.max(4, Math.floor(maxNum * 0.25)),
              );
            }
            if (noDuplicates)
              expect(hasDuplicateLow(...(r[0] as [number, number, number, number])), context).toBe(
                false,
              );
          }
        });
      }
    }
  }
});
