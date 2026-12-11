import type { Random } from '#lib/utils.js';

import type { ARITHMETIC_KINDS } from '#lib/curriculum/games.js';

export type ArithmeticKind = (typeof ARITHMETIC_KINDS)[number];

export interface ArithmeticProblem {
  a: number;
  b: number;
  answer: number;
}

/**
 * A problem with every number in 1..maxNum: `a + b ≤ maxNum`, or
 * `a − b ≥ 1` with `a ≤ maxNum`. Needs maxNum ≥ 2.
 */
export function arithmeticProblem(
  kind: ArithmeticKind,
  maxNum: number,
  random: Random = Math.random,
): ArithmeticProblem {
  const int = (lo: number, hi: number) => lo + Math.floor(random() * (hi - lo + 1));
  if (kind === 'addition') {
    const a = int(1, maxNum - 1);
    const b = int(1, maxNum - a);
    return { a, b, answer: a + b };
  }
  const a = int(2, maxNum);
  const b = int(1, a - 1);
  return { a, b, answer: a - b };
}

/** Digits the keypad must accept for answers up to `maxAnswer`. */
export function answerDigits(maxAnswer: number): number {
  return String(Math.max(0, Math.floor(maxAnswer))).length;
}
