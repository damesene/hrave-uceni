/**
 * The pills of GameProgress: one per round, coloured by how the round went.
 * Pure, so the rules are unit-tested (progress.test.ts).
 */

/** A finished round: judged right or wrong (first try), or just done (games without judging). */
export type RoundResult = 'right' | 'wrong' | 'done';
/** How a pill looks: a result, the round being played, or one still to come. */
export type PillState = RoundResult | 'current' | 'future';

/** Up to this many pills in one row; more wrap into rows of equal length. */
export const PILLS_PER_ROW = 12;

/** Sets a round's result once: its first answer counts, later tries do not change it. */
export function judged(results: readonly RoundResult[], round: number, result: RoundResult) {
  if (results[round] !== undefined) return results as RoundResult[];
  const next = [...results];
  next[round] = result;
  return next;
}

/** Each round's pill (`current` -1: none). A played round shows its result, also while it is still the current one. */
export function pillStates(
  results: readonly (RoundResult | undefined)[],
  count: number,
  current: number,
): { state: PillState; current: boolean }[] {
  return Array.from({ length: count }, (_, i) => ({
    state: results[i] ?? (i === current ? 'current' : 'future'),
    current: i === current,
  }));
}

/** How many pills go in a row: all in one up to 12, else balanced rows (20 → 10 + 10). */
export function pillsPerRow(count: number): number {
  const rows = Math.max(1, Math.ceil(count / PILLS_PER_ROW));
  return Math.ceil(count / rows);
}

/** The text a screen reader says: "Otázka 6 z 10, správně 4, špatně 1". */
export function progressText(
  label: string,
  results: readonly (RoundResult | undefined)[],
  count: number,
  current: number,
  scored: boolean,
): string {
  // No current round (Learn: cards in any order): how many are done.
  const n = current < 0 ? results.filter((r) => r !== undefined).length : current + 1;
  const at = `${label} ${Math.min(n, count)} z ${count}`;
  if (!scored) return at;
  const right = results.filter((r) => r === 'right').length;
  const wrong = results.filter((r) => r === 'wrong').length;
  return `${at}, správně ${right}, špatně ${wrong}`;
}
