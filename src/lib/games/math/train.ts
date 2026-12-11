import type { Random } from '#lib/utils.js';

export interface TrainNumbers {
  total: number;
  /** Wagons taken by the incident (the number the story tells). */
  taken: number;
  /** Wagons left: total − taken, the number the child answers. */
  answer: number;
}

/** A train of minNum..maxNum wagons (at least 2) and how many are taken: 1..total − 1. */
export function trainNumbers(
  minNum: number,
  maxNum: number,
  random: Random = Math.random,
): TrainNumbers {
  const int = (lo: number, hi: number) => lo + Math.floor(random() * (hi - lo + 1));
  const top = Math.max(2, maxNum);
  const total = int(Math.max(2, Math.min(minNum, top)), top);
  const taken = int(1, total - 1);
  return { total, taken, answer: total - taken };
}

/** "vagón" in the Czech form that follows the number n. */
export function wagonWord(n: number): string {
  if (n === 1) return 'vagón';
  if (n >= 2 && n <= 4) return 'vagóny';
  return 'vagónů';
}

/** "zbývá" agreeing with n wagons ("zbývají 3 vagóny", "zbývá 5 vagónů"). */
export function leftVerb(n: number): string {
  return n >= 2 && n <= 4 ? 'zbývají' : 'zbývá';
}

/** An incident sentence with its `{wagon}` placeholder filled in ("2 vagóny"). */
export function incidentLine(template: string, n: number): string {
  return template.replace('{wagon}', `${n} ${wagonWord(n)}`);
}

/** Wagon size in px: smaller wagons for longer trains, so a row still fits. */
export function wagonSize(maxNum: number): number {
  if (maxNum <= 10) return 44;
  if (maxNum <= 15) return 38;
  return 32;
}

/** Wagons per row: 5 on narrow screens (under 500px), else 10. 0 is a width not measured yet. */
export function wagonsPerRow(viewportWidth: number): number {
  return viewportWidth > 0 && viewportWidth < 500 ? 5 : 10;
}

/** Wagon indices 0..n − 1 split into rows of `size`, the last row shorter. */
export function wagonRows(n: number, size: number): number[][] {
  const rows: number[][] = [];
  for (let i = 0; i < n; i += size) {
    rows.push(Array.from({ length: Math.min(size, n - i) }, (_, k) => i + k));
  }
  return rows;
}
