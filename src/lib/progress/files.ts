/**
 * The JSON files in R2 (accounts plan, Data), each with `"version": 1`:
 *
 * ```
 * users.json                         login name -> folder, active
 * users/<login>/user.json            profile, password hash, sessionVersion
 * users/<login>/progress.json       items and best results, every grade
 * users/<login>/history/<YYYY-MM-DD>.json   one file per day (UTC)
 * users/<login>/history/index.json          the days present
 * users/<login>/nest.json           the wallet (src/lib/economy/wallet.ts)
 * ```
 *
 * An account has no grade: the child plays in any grade, each game names
 * the grade it was played in. Items are grade-free (a word known is known
 * in every grade); best results are kept per grade.
 *
 * A day per file keeps each write small (CPU per request stays flat over a
 * month); the parent view will read a month as up to 31 files on demand.
 *
 * The parsers accept what the API and the scripts write and reject anything
 * else, so a broken hand edit affects only that user and is logged.
 */
import { isItemKey, type ItemKey } from './items.js';
import type { BatchAnswer, BatchResult, GameId } from './batch.js';

export const FILE_VERSION = 1;

/** A login name: lowercase letters, digits and hyphens, no diacritics (`anicka`). */
export const LOGIN_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,30}[a-z0-9])?$/;
export const isLogin = (value: unknown): value is string =>
  typeof value === 'string' && LOGIN_PATTERN.test(value);

export const GRADE_PATTERN = /^[0-9]{1,2}$/;

export interface UsersFile {
  version: 1;
  users: Record<string, { folder: string; active: boolean }>;
}

export interface PasswordHash {
  algorithm: 'PBKDF2-SHA256';
  iterations: number;
  /** Base64. */
  salt: string;
  /** Base64, 32 bytes. */
  hash: string;
}

export interface UserFile {
  version: 1;
  login: string;
  /** Display name ("Anička"). */
  name: string;
  /** An emoji, or empty: the first letter of the name is shown. */
  avatar: string;
  /** When the account was made (ISO time). */
  created: string;
  password: PasswordHash;
  /** The parent view's PIN (A5): 4 digits, hashed like the password; null: no PIN (`pnpm user:pin`). */
  pin: PasswordHash | null;
  /** Bumped by `user:passwd` and "log out everywhere": older cookies stop working. */
  sessionVersion: number;
  /**
   * Login attempts that did not succeed yet, counted before the password is
   * checked (so parallel guesses take turns). Forgotten 15 minutes after
   * `lastAttempt`; from 5 on, the next try waits until 30 s after it.
   */
  failedLogins: number;
  lastAttempt: string | null;
  /**
   * The same for the parent view's PIN (F3), counted apart from logins: from
   * 5 on, the next try waits a minute after `lastPinAttempt`. Left out until
   * the first wrong PIN.
   */
  failedPins?: number;
  lastPinAttempt?: string | null;
  /**
   * Raised by `pnpm user:pin` on every change of the PIN (set or removed):
   * a parent token made before it stops working, the child stays logged in.
   * Left out: 0.
   */
  pinVersion?: number;
}

/**
 * An item's state (A10), with short names as progress.json may hold
 * thousands (the bucket's README.md explains them): `l` level 0 to 4, `r`
 * right and `w` wrong answers, `p` times practised (Learn, Pexeso; left out
 * when 0), `t` last answered (ISO time; left out when never answered), `k`
 * since when it is at level 4 (F3, the parent's "Vývoj"; left out below 4),
 * `s` its album sticker (A14, F5; left out until it means something), `i`
 * its review interval in days once known (spaced review, `review.ts`; left
 * out when it is the first, 7, and below 4), `b` when that interval began
 * (ISO time; left out when it is `t` and below 4).
 */
export interface ItemProgress {
  l: number;
  r: number;
  w: number;
  p?: number;
  t?: string;
  k?: string;
  s?: StickerMark;
  i?: number;
  b?: string;
}

/**
 * An item's album sticker (A14, F5), so it is never lost when the level
 * drops again: 1 it was "nejde mi" (level 1) and is not known yet, 2 it
 * reached "umím", 3 it reached "umím" after being "nejde mi" (Odvážlivec).
 * Added without a version change: an item without it has none (an item at
 * level 4 still counts as reached, one at 1 as "nejde mi").
 */
export type StickerMark = 1 | 2 | 3;

export interface BestResult extends BatchResult {
  stars: number;
  at: string;
}

/**
 * A game of the last days ("Tento týden" on "Můj pokrok", the owl's last
 * subject): `id` the game's id (a game sent in parts stays one entry), `g`
 * the game, `gr` the grade it was played in, `at` when it started (ISO
 * time), `n` answers and practised items in it.
 */
export interface RecentGame {
  id: string;
  g: GameId;
  gr: string;
  at: string;
  n: number;
  /**
   * Added in F6 (the day's challenges, computed alike in the browser and the
   * API; left out by older files): `f` 1 once finished, `r` right answers,
   * `s` the stars of its result, `z` the device's offset from UTC in minutes
   * (its local day), `v` its variant; `rd` the mixed watering round it is a
   * part of (F6b: the round counts as one game for the challenges).
   */
  f?: 1;
  r?: number;
  s?: number;
  z?: number;
  v?: string;
  rd?: string;
}

/** Best results of one grade, by game and variant (`english:quiz:unit1`, `math:learn:addition`). */
export type GradeBest = Record<string, BestResult>;

export interface ProgressFile {
  version: 1;
  updated: string;
  /** Every item played, in any grade. */
  items: Record<ItemKey, ItemProgress>;
  /**
   * Best results per grade (`best['1']['english:quiz:unit1']`): an English
   * game's variant is the word set played, and the same unit id names other
   * words in another grade; math limits differ by grade.
   */
  best: Record<string, GradeBest>;
  /**
   * The games of the last `RECENT_DAYS` days, oldest first (added in F2; a
   * file without it reads as none, and `user:rebuild` writes it again).
   */
  recent?: RecentGame[];
  /** The last batch ids stored, so a batch sent twice is stored once. */
  applied: string[];
}

export interface HistoryGame {
  id: string;
  game: GameId;
  /** The grade it was played in. */
  grade: string;
  variant?: string;
  started: string;
  finished: boolean;
  result?: BatchResult;
  seconds?: number;
  answers: BatchAnswer[];
  practised: ItemKey[];
  /** The batches it came in. */
  batches: string[];
  /**
   * When each batch reached the API (server time, `rcv`) and how many
   * answers (`a`) and practised items (`p`) it brought, in arrival order:
   * `user:rebuild` replays the game part by part at those times, between
   * the parent's changes, as the API applied it. Left out by files written
   * before (replayed at `started`).
   */
  parts?: GamePart[];
}

export interface GamePart {
  rcv: string;
  a: number;
  p: number;
}

const isGamePart = (v: unknown): v is GamePart =>
  isRecord(v) &&
  isString(v.rcv) &&
  Number.isFinite(Date.parse(v.rcv)) &&
  isCount(v.a) &&
  isCount(v.p);

/** What a parent may do to one item in the parent view (F3, A19). */
export const PARENT_ACTIONS = ['known', 'reset'] as const;
export type ParentActionKind = (typeof PARENT_ACTIONS)[number];

/**
 * A parent's change to one item, kept in the day's history so
 * `user:rebuild` makes it again: `known` sets level 4 ("umí to"), `reset`
 * forgets the item (level 0, counts cleared).
 */
export interface ParentAction {
  item: ItemKey;
  action: ParentActionKind;
  /** ISO time. */
  at: string;
}

/**
 * One line of the acorn ledger (F6), kept in the history day it happened
 * (UTC), so `user:rebuild` makes the wallet again:
 * - `game`: a finished game's acorns (`n` may be 0: past the soft daily limit without gold, sent too late, a part of a round; the games still count), `d` the child's local day, `game` its id, `b` the batch;
 * - `challenge`: a daily challenge paid, `ch` its id with its grade
 *   (`2:games`, `challengeKey`), `d`, `game` the game that finished it, `b`;
 * - `shop`: a purchase, `n` negative, `p` its id, `kind` and `args` as the app
 *   sent them (rebuilding runs the same purchase again), `gr` the grade it
 *   was bought in (a seed goes to that grade's garden);
 * - `change` (F6b): a free change that rode with batch `b` (moving or pulling
 *   out a plant, picking fruit, giving fruit to the owl), `n` 0, `i` its place
 *   in the batch, `kind` and `args`, `gr`;
 * - `parent` (A19): acorns the parent added (`n` positive) or took (`n`
 *   negative, never more than the balance then), `p` the request's id,
 *   `note` the parent's note if any (never shown to the child).
 * A game line also carries `gr`, the grade it was played in (its garden
 * gets the sunshine), and for the garden's own rounds `gd` (`water` or `weed`),
 * `a` the questions answered and `r` those right (F6b, `tickYard`), on a
 * weed's round `w` the cell of the weed it pulls (`flowerbed-0-1`); `pt` 1 on a
 * game that is a part of a mixed watering round but not its last: it waters
 * (its `a`), earns nothing and is not counted again for the feeder and wishes.
 * `at` is when the API stored it; `capped` 1 when the soft daily limit took some or all.
 */
export interface LedgerEntry {
  at: string;
  n: number;
  why: LedgerWhy;
  d?: string;
  game?: string;
  b?: string;
  ch?: string;
  p?: string;
  kind?: string;
  args?: Record<string, unknown>;
  capped?: 1;
  gr?: string;
  gd?: 'water' | 'weed';
  a?: number;
  r?: number;
  i?: number;
  w?: string;
  pt?: 1;
  note?: string;
}

export const LEDGER_WHYS = ['game', 'challenge', 'shop', 'change', 'parent'] as const;
/** The longest note a ledger line keeps (the parent's, `PARENT_NOTE_MAX` in numbers.ts). */
const NOTE_MAX = 200;
export type LedgerWhy = (typeof LEDGER_WHYS)[number];

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export function isLedgerEntry(value: unknown): value is LedgerEntry {
  if (!isRecord(value) || !isString(value.at) || !Number.isFinite(Date.parse(value.at)))
    return false;
  if (typeof value.n !== 'number' || !Number.isSafeInteger(value.n)) return false;
  if (!LEDGER_WHYS.includes(value.why as LedgerWhy)) return false;
  for (const key of ['game', 'b', 'ch', 'p', 'kind'] as const)
    if (value[key] !== undefined && !isString(value[key])) return false;
  if (value.gr !== undefined && !(isString(value.gr) && GRADE_PATTERN.test(value.gr))) return false;
  if (value.gd !== undefined && value.gd !== 'water' && value.gd !== 'weed') return false;
  if (value.w !== undefined && !(isString(value.w) && /^[a-z]+-\d-\d$/.test(value.w))) return false;
  for (const key of ['a', 'r', 'i'] as const)
    if (value[key] !== undefined && !isCount(value[key])) return false;
  if (value.d !== undefined && !(isString(value.d) && DAY.test(value.d))) return false;
  if (value.args !== undefined && !isRecord(value.args)) return false;
  if (value.capped !== undefined && value.capped !== 1) return false;
  if (value.pt !== undefined && value.pt !== 1) return false;
  if (value.note !== undefined && !(isString(value.note) && value.note.length <= NOTE_MAX))
    return false;
  return true;
}

export interface HistoryFile {
  version: 1;
  /** `YYYY-MM-DD` (UTC). */
  day: string;
  games: HistoryGame[];
  /** The parent's changes that day, oldest first (F3; left out when none). */
  actions?: ParentAction[];
  /** Acorns earned and spent that day, in the order stored (F6; left out when none). */
  ledger?: LedgerEntry[];
}

/** The history days present, so the scripts find them (R2 cannot be listed through wrangler). */
export interface HistoryIndex {
  version: 1;
  days: string[];
}

export const usersKey = 'users.json';
export const userKey = (login: string) => `users/${login}/user.json`;
export const progressKey = (login: string) => `users/${login}/progress.json`;
export const historyKey = (login: string, day: string) => `users/${login}/history/${day}.json`;
export const historyIndexKey = (login: string) => `users/${login}/history/index.json`;

export const emptyProgress = (now: string): ProgressFile => ({
  version: 1,
  updated: now,
  items: {},
  best: {},
  recent: [],
  applied: [],
});

export const emptyHistory = (day: string): HistoryFile => ({ version: 1, day, games: [] });
export const emptyIndex = (): HistoryIndex => ({ version: 1, days: [] });

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isString = (value: unknown): value is string => typeof value === 'string';
const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;

function isHash(value: unknown): value is PasswordHash {
  return (
    isRecord(value) &&
    value.algorithm === 'PBKDF2-SHA256' &&
    isCount(value.iterations) &&
    (value.iterations as number) >= 1000 &&
    isString(value.salt) &&
    isString(value.hash)
  );
}

export function parseUsers(value: unknown): UsersFile | null {
  if (!isRecord(value) || value.version !== 1 || !isRecord(value.users)) return null;
  for (const [login, entry] of Object.entries(value.users)) {
    if (!isLogin(login) || !isRecord(entry)) return null;
    if (!isLogin(entry.folder) || typeof entry.active !== 'boolean') return null;
  }
  return value as unknown as UsersFile;
}

export function parseUser(value: unknown): UserFile | null {
  if (!isRecord(value) || value.version !== 1) return null;
  const v = value;
  if (!isLogin(v.login) || !isString(v.name) || v.name.length === 0) return null;
  if (!isString(v.avatar)) return null;
  if (!isString(v.created) || !isHash(v.password)) return null;
  if (v.pin !== null && !isHash(v.pin)) return null;
  if (!isCount(v.sessionVersion) || !isCount(v.failedLogins)) return null;
  if (v.lastAttempt !== null && !isString(v.lastAttempt)) return null;
  if (v.failedPins !== undefined && !isCount(v.failedPins)) return null;
  if (v.pinVersion !== undefined && !isCount(v.pinVersion)) return null;
  if (v.lastPinAttempt !== undefined && v.lastPinAttempt !== null && !isString(v.lastPinAttempt))
    return null;
  return v as unknown as UserFile;
}

export function parseProgress(value: unknown): ProgressFile | null {
  if (!isRecord(value) || value.version !== 1 || !isString(value.updated)) return null;
  if (!isRecord(value.items) || !isRecord(value.best)) return null;
  for (const [grade, best] of Object.entries(value.best))
    if (!GRADE_PATTERN.test(grade) || !isRecord(best) || !Object.values(best).every(isRecord))
      return null;
  if (!Array.isArray(value.applied) || !value.applied.every(isString)) return null;
  if (value.recent !== undefined) {
    if (!Array.isArray(value.recent)) return null;
    for (const game of value.recent) {
      if (!isRecord(game) || !isString(game.id) || !isString(game.g)) return null;
      if (!isString(game.gr) || !GRADE_PATTERN.test(game.gr)) return null;
      if (!isString(game.at) || !isCount(game.n)) return null;
      if (game.f !== undefined && game.f !== 1) return null;
      if (game.r !== undefined && !isCount(game.r)) return null;
      if (game.s !== undefined && !isCount(game.s)) return null;
      if (game.z !== undefined && !Number.isSafeInteger(game.z)) return null;
      if (game.v !== undefined && !isString(game.v)) return null;
      if (game.rd !== undefined && !isString(game.rd)) return null;
    }
  }
  // Keys, then each value: much faster than `Object.values` over thousands of items.
  const items = value.items;
  for (const key of Object.keys(items)) {
    const item = items[key];
    if (!isRecord(item) || !isCount(item.l) || (item.l as number) > 4) return null;
    if (!isCount(item.r) || !isCount(item.w)) return null;
    if (item.p !== undefined && !isCount(item.p)) return null;
    if (item.t !== undefined && !isString(item.t)) return null;
    if (item.k !== undefined && !isString(item.k)) return null;
    if (item.s !== undefined && item.s !== 1 && item.s !== 2 && item.s !== 3) return null;
    if (item.i !== undefined && !isInterval(item.i)) return null;
    if (item.b !== undefined && !(isString(item.b) && Number.isFinite(Date.parse(item.b))))
      return null;
  }
  return value as unknown as ProgressFile;
}

/** A review interval in days: a whole number from 1 to 365. */
const isInterval = (value: unknown): boolean =>
  Number.isSafeInteger(value) && (value as number) >= 1 && (value as number) <= 365;

export function parseHistory(value: unknown): HistoryFile | null {
  if (!isRecord(value) || value.version !== 1 || !isString(value.day)) return null;
  if (!Array.isArray(value.games)) return null;
  for (const game of value.games) {
    if (!isRecord(game) || !isString(game.id) || !isString(game.game)) return null;
    if (!isString(game.grade) || !GRADE_PATTERN.test(game.grade)) return null;
    if (!Array.isArray(game.answers) || !Array.isArray(game.practised)) return null;
    if (!Array.isArray(game.batches)) return null;
    if (game.parts !== undefined && (!Array.isArray(game.parts) || !game.parts.every(isGamePart)))
      return null;
  }
  if (value.actions !== undefined) {
    if (!Array.isArray(value.actions)) return null;
    for (const a of value.actions) if (!isParentAction(a)) return null;
  }
  if (
    value.ledger !== undefined &&
    (!Array.isArray(value.ledger) || !value.ledger.every(isLedgerEntry))
  )
    return null;
  return value as unknown as HistoryFile;
}

export function isParentAction(value: unknown): value is ParentAction {
  return (
    isRecord(value) &&
    isItemKey(value.item) &&
    PARENT_ACTIONS.includes(value.action as ParentActionKind) &&
    isString(value.at) &&
    Number.isFinite(Date.parse(value.at))
  );
}

export function parseIndex(value: unknown): HistoryIndex | null {
  if (!isRecord(value) || value.version !== 1) return null;
  if (!Array.isArray(value.days) || !value.days.every(isString)) return null;
  return value as unknown as HistoryIndex;
}

/** An object or array holding only plain values (no object or array inside). */
function isFlat(value: object): boolean {
  for (const key in value) {
    const v = (value as Record<string, unknown>)[key];
    if (typeof v === 'object' && v !== null) return false;
  }
  return true;
}

/**
 * Every file readable by a human: indented, but an object or array holding
 * only plain values on one line as compact JSON (an item
 * `"math:7+8": {"l":2,"r":1,"w":0}`, an answer), so thousands of items stay a
 * line each. Native `JSON.stringify` writes those lines: this runs on every
 * results request (CPU, plan F1); the lines are joined as they are written
 * (a line is never empty: it starts with its indent).
 */
export function formatFile(value: unknown): string {
  const write = (v: unknown, indent: string): string => {
    if (typeof v !== 'object' || v === null) return JSON.stringify(v);
    if (indent !== '' && isFlat(v)) return JSON.stringify(v);
    const inner = `${indent}  `;
    let lines = '';
    if (Array.isArray(v)) {
      for (const x of v) lines += `${lines ? ',\n' : ''}${inner}${write(x, inner)}`;
      return lines ? `[\n${lines}\n${indent}]` : '[]';
    }
    for (const key in v) {
      const x = (v as Record<string, unknown>)[key];
      if (x !== undefined)
        lines += `${lines ? ',\n' : ''}${inner}${JSON.stringify(key)}: ${write(x, inner)}`;
    }
    return lines ? `{\n${lines}\n${indent}}` : '{}';
  };
  return `${write(value, '')}\n`;
}
