/**
 * The pills of GameProgress: one per round, coloured by how the round went.
 * Only for games played in rounds that are judged (a game without rounds, such
 * as Learn or Pexeso, has no strip; the Pyramid has one pill per pyramid,
 * never one per cell). Pure, so the rules are
 * unit-tested (progress.test.ts).
 */

/** A judged round: right or wrong at the first try. */
export type RoundResult = 'right' | 'wrong';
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

/** Each round's pill. A played round shows its result, also while it is still the current one. */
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
): string {
  const at = `${label} ${Math.min(current + 1, count)} z ${count}`;
  const right = results.filter((r) => r === 'right').length;
  const wrong = results.filter((r) => r === 'wrong').length;
  return `${at}, správně ${right}, špatně ${wrong}`;
}
