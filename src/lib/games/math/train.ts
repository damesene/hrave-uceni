import type { Random } from '#lib/utils.js';

export interface TrainNumbers {
  total: number;
  /** Wagons left after the incident (what the child sees). */
  shown: number;
  /** Wagons taken: total − shown. */
  answer: number;
}

/** A train of minNum..maxNum wagons (at least 2) and how many are left: 1..total − 1. */
export function trainNumbers(
  minNum: number,
  maxNum: number,
  random: Random = Math.random,
): TrainNumbers {
  const int = (lo: number, hi: number) => lo + Math.floor(random() * (hi - lo + 1));
  const top = Math.max(2, maxNum);
  const total = int(Math.max(2, Math.min(minNum, top)), top);
  const shown = int(1, total - 1);
  return { total, shown, answer: total - shown };
}
