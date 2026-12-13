/**
 * The JSON files in R2 (accounts plan, Data), each with `"version": 1`:
 *
 * ```
 * users.json                         login name -> folder, active
 * users/<login>/user.json            profile, password hash, sessionVersion
 * users/<login>/grade-<id>/progress.json
 * users/<login>/grade-<id>/history/<YYYY-MM>.json
 * ```
 *
 * The parsers accept what the API and the scripts write and reject anything
 * else, so a broken hand edit affects only that user and is logged.
 */
import type { ItemKey } from './items.js';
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
  grade: string;
  /** When the account was made (ISO time). */
  created: string;
  password: PasswordHash;
  /** The parent view's PIN (A5), later. */
  pin: PasswordHash | null;
  /** Bumped by `user:passwd` and "log out everywhere": older cookies stop working. */
  sessionVersion: number;
  /** Failed logins in a row; from 5 on, a short wait (`lockedUntil`). */
  failedLogins: number;
  lockedUntil: string | null;
}

/** An item's state (A10): level 0 to 4, counts, last answer. */
export interface ItemProgress {
  level: number;
  right: number;
  wrong: number;
  /** Seen in Learn or Pexeso. */
  practised: number;
  /** Last answered (ISO time); null when only practised. */
  last: string | null;
}

export interface BestResult extends BatchResult {
  stars: number;
  at: string;
}

export interface ProgressFile {
  version: 1;
  grade: string;
  updated: string;
  items: Record<ItemKey, ItemProgress>;
  /** Best result per game (`english:quiz`, `math:learn:addition`). */
  best: Record<string, BestResult>;
  /** History months with data, oldest first (the scripts read them). */
  months: string[];
  /** The last batch ids stored, so a batch sent twice is stored once. */
  applied: string[];
}

export interface HistoryGame {
  id: string;
  game: GameId;
  variant?: string;
  started: string;
  finished: boolean;
  result?: BatchResult;
  seconds?: number;
  answers: BatchAnswer[];
  practised: ItemKey[];
  /** The batches it came in. */
  batches: string[];
}

export interface HistoryFile {
  version: 1;
  month: string;
  games: HistoryGame[];
}

export const usersKey = 'users.json';
export const userKey = (login: string) => `users/${login}/user.json`;
export const progressKey = (login: string, grade: string) =>
  `users/${login}/grade-${grade}/progress.json`;
export const historyKey = (login: string, grade: string, month: string) =>
  `users/${login}/grade-${grade}/history/${month}.json`;

export const emptyProgress = (grade: string, now: string): ProgressFile => ({
  version: 1,
  grade,
  updated: now,
  items: {},
  best: {},
  months: [],
  applied: [],
});

export const emptyHistory = (month: string): HistoryFile => ({ version: 1, month, games: [] });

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
  if (!isString(v.avatar) || !isString(v.grade) || !GRADE_PATTERN.test(v.grade)) return null;
  if (!isString(v.created) || !isHash(v.password)) return null;
  if (v.pin !== null && !isHash(v.pin)) return null;
  if (!isCount(v.sessionVersion) || !isCount(v.failedLogins)) return null;
  if (v.lockedUntil !== null && !isString(v.lockedUntil)) return null;
  return v as unknown as UserFile;
}

export function parseProgress(value: unknown): ProgressFile | null {
  if (!isRecord(value) || value.version !== 1 || !isString(value.grade)) return null;
  if (!isRecord(value.items) || !isRecord(value.best)) return null;
  if (!Array.isArray(value.months) || !value.months.every(isString)) return null;
  if (!Array.isArray(value.applied) || !value.applied.every(isString)) return null;
  for (const item of Object.values(value.items)) {
    if (!isRecord(item) || !isCount(item.level) || (item.level as number) > 4) return null;
    if (!isCount(item.right) || !isCount(item.wrong) || !isCount(item.practised)) return null;
    if (item.last !== null && !isString(item.last)) return null;
  }
  return value as unknown as ProgressFile;
}

export function parseHistory(value: unknown): HistoryFile | null {
  if (!isRecord(value) || value.version !== 1 || !isString(value.month)) return null;
  if (!Array.isArray(value.games)) return null;
  for (const game of value.games) {
    if (!isRecord(game) || !isString(game.id) || !isString(game.game)) return null;
    if (!Array.isArray(game.answers) || !Array.isArray(game.practised)) return null;
    if (!Array.isArray(game.batches)) return null;
  }
  return value as unknown as HistoryFile;
}

/** Every file pretty-printed (A: hand-editable). */
export const formatFile = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;
