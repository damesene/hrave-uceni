/**
 * The wallet (F6, owner: "one wallet per account, stored with the nest"):
 * `users/<login>/nest.json`, one per account like the progress, so acorns
 * and the nest are the same in every grade. Every acorn earned or spent is also a line
 * of the ledger in the day's history (`LedgerEntry`), so `user:rebuild`
 * makes the wallet again (ledger.ts). Pure, relative imports only.
 */
import { emptyNest, normalizeNest, type NestState } from '../nest/state.js';
import { isLedgerEntry, type LedgerEntry } from '../progress/files.js';
import { DAYS_KEPT } from './numbers.js';

/**
 * A local day's counters: `g` acorns from games (the cap), `c` challenges
 * paid, `f` games finished (a watering round once, like the cap; spells
 * open after `SPELL_GAMES_TODAY`; absent: none).
 */
export interface DayEarned {
  g: number;
  f?: number;
  c: string[];
}

export interface WalletFile {
  version: 1;
  /** Acorns to spend; never below 0. */
  acorns: number;
  /** Games finished, all grades together (unlocks by games). */
  games: number;
  /** What the child owns, wears and placed, colours and spells. */
  nest: NestState;
  /** Per local day (`YYYY-MM-DD`), the last `DAYS_KEPT` days with anything. */
  days: Record<string, DayEarned>;
  /** Batch and purchase ids already applied (a request sent twice counts once). */
  applied: string[];
  /**
   * The last purchases' ledger lines (at most `SPENT_KEPT`), so a purchase
   * sent again after its history write failed still gets its line.
   */
  spent?: LedgerEntry[];
  /**
   * Further parts by their modules (F6b: the garden, the feeder, wishes),
   * each kept as its module wrote it (`walletPart`); a part this code does not
   * know is kept untouched.
   */
  parts?: Record<string, unknown>;
  updated: string;
}

/** Ids kept in `applied`. */
export const WALLET_APPLIED_KEPT = 200;
/** Purchases kept in `spent`. */
export const SPENT_KEPT = 20;

export const walletKey = (login: string) => `users/${login}/nest.json`;

export const emptyWallet = (now: string): WalletFile => ({
  version: 1,
  acorns: 0,
  games: 0,
  nest: emptyNest(),
  days: {},
  applied: [],
  updated: now,
});

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isCount = (v: unknown): v is number =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * nest.json as the API and the scripts write it, or null. The counts must be
 * right (an invalid file affects only its user and is logged); the nest
 * itself is made valid (`normalizeNest`: unknown items dropped), so a hand
 * edit of what the owl wears never breaks the file.
 */
export function parseWallet(value: unknown): WalletFile | null {
  if (!isRecord(value) || value.version !== 1) return null;
  if (!isCount(value.acorns) || !isCount(value.games)) return null;
  if (!isRecord(value.nest) || !isRecord(value.days)) return null;
  if (!Array.isArray(value.applied) || !value.applied.every((id) => typeof id === 'string'))
    return null;
  if (typeof value.updated !== 'string') return null;
  if (value.parts !== undefined && !isRecord(value.parts)) return null;
  if (
    value.spent !== undefined &&
    !(Array.isArray(value.spent) && value.spent.every(isLedgerEntry))
  )
    return null;
  const days: Record<string, DayEarned> = {};
  for (const [day, earned] of Object.entries(value.days)) {
    if (!DAY.test(day) || !isRecord(earned) || !isCount(earned.g)) return null;
    if (!Array.isArray(earned.c) || !earned.c.every((c) => typeof c === 'string')) return null;
    if (earned.f !== undefined && !isCount(earned.f)) return null;
    days[day] = { g: earned.g, c: [...earned.c] };
    if (earned.f) days[day].f = earned.f;
  }
  const wallet: WalletFile = {
    version: 1,
    acorns: value.acorns,
    games: value.games,
    nest: normalizeNest(value.nest),
    days,
    applied: [...(value.applied as string[])],
    updated: value.updated,
  };
  if (value.parts) wallet.parts = { ...value.parts };
  if (value.spent) wallet.spent = [...(value.spent as LedgerEntry[])];
  return wallet;
}

/** The last `DAYS_KEPT` days of counters. */
export function keepDays(days: Record<string, DayEarned>): Record<string, DayEarned> {
  const kept = Object.keys(days).sort().slice(-DAYS_KEPT);
  return Object.fromEntries(kept.map((d) => [d, days[d]]));
}

/** `applied` with `id` added, the oldest dropped. */
export const withApplied = (applied: readonly string[], id: string): string[] =>
  [...applied, id].slice(-WALLET_APPLIED_KEPT);

/**
 * A part of the wallet another module owns (F6b's garden): its key, its
 * empty value and how to make a stored value valid. Read and write it with
 * `walletPart` and `withPart`; the wallet file stays one file.
 */
export interface WalletPart<T> {
  key: string;
  empty(): T;
  normalize(raw: unknown): T;
}

export function walletPart<T>(wallet: Pick<WalletFile, 'parts'>, part: WalletPart<T>): T {
  const raw = wallet.parts?.[part.key];
  return raw === undefined ? part.empty() : part.normalize(raw);
}

export function withPart<T>(wallet: WalletFile, part: WalletPart<T>, value: T): WalletFile {
  return { ...wallet, parts: { ...wallet.parts, [part.key]: value } };
}
