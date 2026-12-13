/**
 * Counting games for the garden, the feeder and the wishes (accounts plan,
 * F6b): everything that happens "with a game" is driven by the games the
 * progress lists (`recent`, the games of the last 10 days, each with its id),
 * never by time. Each slice keeps the ids it has already counted; a game is
 * counted once, when the slice is next synced (the page is opened), however
 * late. Pure, relative imports only (the API may run it later).
 */
import { localDay } from '../progress/parent.js';

/** A game as the progress lists it (`RecentGame`: `id`, start time `at`). */
export interface GameTick {
  id: string;
  at?: string;
}

/**
 * The games not counted yet, in the order given, and the ids to keep: the
 * ids listed now (an id that left the list can never come back, so the kept
 * list never grows past the progress's own `recent`). `seen` null: the slice
 * is new, every game listed now counts as seen and none is fresh.
 */
export function freshGames(
  seen: readonly string[] | null,
  games: readonly GameTick[],
): { fresh: GameTick[]; seen: string[] } {
  const ids = [...new Set(games.map((g) => g.id))];
  if (seen === null) return { fresh: [], seen: ids };
  const known = new Set(seen);
  const fresh: GameTick[] = [];
  for (const g of games)
    if (!known.has(g.id)) {
      known.add(g.id);
      fresh.push(g);
    }
  return { fresh, seen: ids };
}

/** Ids added to `seen` (games the slice should never count, such as its own watering rounds). */
export function withSeen(seen: readonly string[] | null, ids: readonly string[]): string[] {
  return [...new Set([...(seen ?? []), ...ids])];
}

/** The device's local day (`YYYY-MM-DD`) of a time. */
export const dayOf = (now: number): string => localDay(now);

/** Whole days from one local day to another (negative when `to` is before `from`). */
export function daysBetween(from: string, to: string): number {
  const parse = (d: string) => {
    const [y, m, day] = d.split('-').map(Number);
    return Date.UTC(y, m - 1, day);
  };
  return Math.round((parse(to) - parse(from)) / 86_400_000);
}

export const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** A stored list of game ids made valid (null: never synced). */
export function parseSeen(raw: unknown): string[] | null {
  if (!Array.isArray(raw)) return null;
  return [...new Set(raw.filter((id): id is string => typeof id === 'string' && id.length <= 64))];
}

export const isCount = (v: unknown): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= 0;
