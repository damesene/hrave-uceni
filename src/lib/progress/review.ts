/**
 * Spaced review of known items (owner, 2026-12-13; replaces A10's "14 days
 * unseen drop to 3"): every item kind (a word by direction, a math fact, a
 * clock task) gets a review interval once it reaches "umím". Decay is worked
 * out when the progress is read, from the last time the item was seen (`t`)
 * and its interval (`i`), never written in the background. The interval
 * grows from when it began (`b`, else `t`), so an item played often climbs
 * the ladder too. All numbers are here. Pure, relative imports only (the Functions bundle it).
 */
import type { ItemProgress } from './files.js';

/** "umím". */
export const MAX_LEVEL = 4;

/**
 * The review intervals in days: 7 when an item first reaches "umím" (and
 * again after a wrong answer), one step up for each right answer at or after
 * the interval's end (counted from when it began), the last kept.
 */
export const REVIEW_LADDER = [7, 14, 30, 60] as const;
/** The interval of a known item without `i` in progress.json. */
export const FIRST_INTERVAL = REVIEW_LADDER[0];
/** Past its interval a known item counts as this ("zopakovat", 🔁, due). */
export const DUE_LEVEL = 3;
/**
 * Past `FLOOR_AFTER` intervals it counts as this ("učím se"); time alone
 * never takes an item lower ("nejde mi" comes only from wrong answers).
 */
export const DECAY_FLOOR = 2;
export const FLOOR_AFTER = 2;

const DAY_MS = 86_400_000;

type Reviewed = Pick<ItemProgress, 'l' | 't' | 'i' | 'b'>;

/** A known item's interval in days (`i`, or the first); null below "umím". */
export function intervalOf(item: Reviewed): number | null {
  return item.l >= MAX_LEVEL ? (item.i ?? FIRST_INTERVAL) : null;
}

/** Whole intervals since a known item was last seen (0 when not known or never seen). */
function intervalsPast(item: Reviewed, now: number): number {
  const interval = intervalOf(item);
  if (interval === null || item.t === undefined) return 0;
  return (now - Date.parse(item.t)) / (interval * DAY_MS);
}

/**
 * The level now: a known item past its interval counts as `DUE_LEVEL`,
 * past `FLOOR_AFTER` intervals as `DECAY_FLOOR`; any other item as stored.
 */
export function effectiveLevel(item: Reviewed, now: number): number {
  const past = intervalsPast(item, now);
  if (past >= FLOOR_AFTER) return DECAY_FLOOR;
  if (past >= 1) return DUE_LEVEL;
  return item.l;
}

/** A known item due again ("zopakovat"): reached "umím" and past its interval now. */
export const isDue = (item: Reviewed, now: number): boolean => intervalsPast(item, now) >= 1;

/** The next step of the ladder after `days` (the last step stays). */
export function nextRung(days: number): number {
  return REVIEW_LADDER.find((d) => d > days) ?? REVIEW_LADDER[REVIEW_LADDER.length - 1];
}

/** When a known item's interval began (`b`, else the last answer `t`), in ms; null when unknown. */
export function intervalStart(item: Reviewed): number | null {
  const start = item.b ?? item.t;
  return item.l >= MAX_LEVEL && start !== undefined ? Date.parse(start) : null;
}

/**
 * The review interval after an answer at `at` (ISO time) took `item` to
 * `level`, with `t` the item's last answer after it: `i` in days and `b`
 * when it began, each undefined when not written (`i` the first, `b` equal
 * to `t`, both below "umím"). A wrong answer resets it (the level drops
 * below "umím"); reaching "umím" starts the first now; a right answer on a
 * known item due again (from `t`, the quick return) or at or after its
 * interval's end (from `b`) starts the next rung now; an earlier one keeps
 * the interval and when it began.
 */
export function nextReview(
  item: Reviewed,
  level: number,
  at: string,
  t: string,
): Pick<ItemProgress, 'i' | 'b'> {
  if (level < MAX_LEVEL) return {};
  const when = Date.parse(at);
  const interval = intervalOf(item);
  const start = intervalStart(item);
  let days: number;
  let began: string;
  if (interval === null) [days, began] = [FIRST_INTERVAL, at];
  else if (isDue(item, when) || (start !== null && when >= start + interval * DAY_MS))
    [days, began] = [nextRung(interval), at];
  else [days, began] = [interval, item.b ?? item.t ?? at];
  return {
    i: days === FIRST_INTERVAL ? undefined : days,
    b: began === t ? undefined : began,
  };
}

/** A right answer on a known item past its interval brings it straight back to "umím". */
export const quickReturn = (item: Reviewed, right: boolean, at: number): boolean =>
  right && isDue(item, at);
