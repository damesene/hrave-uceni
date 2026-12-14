/**
 * The child's local day from a time and the device's offset from UTC (F6).
 * The browser and the API compute it alike from the same numbers (a game's
 * `tz`, a purchase's `tz`), so the daily cap, the challenges and the spells
 * end at the child's midnight, not the server's. Pure.
 */

/** `YYYY-MM-DD` of `at` (ISO time or ms) in a zone `tz` minutes east of UTC. */
export function localDayAt(at: string | number, tz = 0): string {
  const ms = typeof at === 'string' ? Date.parse(at) : at;
  return new Date(ms + tz * 60_000).toISOString().slice(0, 10);
}

/** The device's offset from UTC now (east positive: Prague in winter 60). */
export const deviceOffset = (at: Date = new Date()): number => {
  const offset = -at.getTimezoneOffset();
  // -0 for UTC would be written as 0 anyway; keep it a plain 0.
  return offset === 0 ? 0 : offset;
};

/** Whole days from day `a` to day `b` (`YYYY-MM-DD`), negative when `b` is earlier. */
export const daysFrom = (a: string, b: string): number =>
  Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
