/**
 * The dev clock ("Další den", `pnpm dev` only): whole days added to the
 * page's time. Instead of a clock threaded through the app, `Date` itself is
 * shifted (as Playwright's clock does): `Date.now()` and `new Date()` run
 * the offset ahead, so the app, the recorder, the local days, the
 * challenges and the in-page API all see the same day. A date given
 * explicitly (`new Date(iso)`) is untouched. The offset is stored under the
 * dev prefix and applied at every start, before the app runs.
 */
import type { KeyValueStorage } from '#lib/state/storage.js';
import { DEV_PREFIX } from './marker.js';

const OFFSET_KEY = `${DEV_PREFIX}clock-days`;
export const DAY_MS = 86_400_000;

export interface DevClock {
  /** Days the clock runs ahead. */
  readonly days: number;
  setDays(days: number): void;
  /** The dev time (ms). */
  now(): number;
}

const RealDate = Date;

/** Days ahead as stored (0 when none or not a whole number). */
export function storedDays(storage: KeyValueStorage): number {
  const days = Number(storage.get(OFFSET_KEY) ?? 0);
  return Number.isSafeInteger(days) && days >= 0 ? days : 0;
}

/**
 * The dev clock. `install` shifts the page's `Date` by the offset (the
 * browser; tests leave it out and use `now()`).
 */
export function devClock(storage: KeyValueStorage, install = false): DevClock {
  let days = storedDays(storage);
  const now = () => RealDate.now() + days * DAY_MS;
  if (install) shiftDate(now);
  return {
    get days() {
      return days;
    },
    setDays(value) {
      days = Math.max(0, Math.floor(value));
      if (days === 0) storage.remove(OFFSET_KEY);
      else storage.set(OFFSET_KEY, String(days));
    },
    now,
  };
}

/** Replaces the global `Date` by one whose current time is `now()`. */
function shiftDate(now: () => number): void {
  class DevDate extends RealDate {
    constructor(...args: unknown[]) {
      if (args.length === 0) super(now());
      else super(...(args as [string | number | Date]));
    }
    static override now(): number {
      return now();
    }
  }
  globalThis.Date = DevDate as DateConstructor;
}
