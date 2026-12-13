/**
 * The results batch (accounts plan, A2): what the browser queues while a
 * logged-in child plays and sends at the end of a game (at most every 2
 * minutes) or on page hide. The API validates it strictly with
 * `parseBatch`; nothing in it names the user or the grade (the session
 * cookie does).
 */
import { isItemKey, type ItemKey } from './items.js';

/** Every game that records, as `<subject>:<game>`. `registry.test.ts` keeps it equal to the registry. */
export const GAME_IDS = [
  'english:learn',
  'english:pexeso',
  'english:quiz',
  'english:truefalse',
  'english:chain',
  'english:speech',
  'math:learn',
  'math:pyramids',
  'math:cauldron',
  'math:train',
  'math:problems',
  'world:clock',
] as const;
export type GameId = (typeof GAME_IDS)[number];

/** The scoring modes of a result (`SCORING_MODES` in `src/lib/data/scoring.ts`, checked by a test). */
export const RESULT_MODES = ['score', 'pexeso', 'chain'] as const;
export type ResultMode = (typeof RESULT_MODES)[number];

export interface BatchResult {
  correct: number;
  total: number;
  mode: ResultMode;
  /** Seconds, for time-scored games played without a mistake. */
  time?: number;
}

/** One answer at the first try. */
export interface BatchAnswer {
  item: ItemKey;
  right: boolean;
  /** When it was answered (ISO time). */
  at: string;
}

/**
 * One game played, or the part of it played since the last send: the same
 * `id` may come again with more answers, and the API merges them.
 */
export interface BatchGame {
  /** Made by the browser for each game played. */
  id: string;
  game: GameId;
  /** The variant played (`addition`, `analog`), when the game has variants. */
  variant?: string;
  /** When the game started (ISO time); its history month. */
  started: string;
  /** The game reached its end (its result is known). */
  finished: boolean;
  result?: BatchResult;
  /** Seconds played, at the end. */
  seconds?: number;
  answers: BatchAnswer[];
  /** Items seen in Learn and Pexeso: practised, mastery unchanged. */
  practised: ItemKey[];
}

export interface ResultsBatch {
  version: 1;
  /** Made by the browser per send, so a batch sent twice is stored once. */
  id: string;
  games: BatchGame[];
}

export const BATCH_LIMITS = {
  /** Bytes of the request body. */
  bytes: 64 * 1024,
  games: 50,
  answersPerGame: 300,
  practisedPerGame: 300,
  /** A finished game played longer than this is not believed. */
  seconds: 6 * 3600,
  /** Counts in a result. */
  count: 1000,
  /** Times may lie this far in the past (a queue kept offline) ... */
  pastDays: 366,
  /** ... and this far ahead (a wrong clock on the device). */
  futureDays: 1,
} as const;

const ID_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;
const VARIANT_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ISO_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/;
const DAY_MS = 86_400_000;

export const isBatchId = (value: unknown): value is string =>
  typeof value === 'string' && ID_PATTERN.test(value);

/** An ISO time (as `toISOString` writes it) inside the accepted window around `now`. */
function isTime(value: unknown, now: number): value is string {
  if (typeof value !== 'string' || !ISO_PATTERN.test(value)) return false;
  const t = Date.parse(value);
  return (
    Number.isFinite(t) &&
    t >= now - BATCH_LIMITS.pastDays * DAY_MS &&
    t <= now + BATCH_LIMITS.futureDays * DAY_MS
  );
}

const isCount = (value: unknown, max: number): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= max;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function hasOnly(value: Record<string, unknown>, keys: readonly string[]): boolean {
  return Object.keys(value).every((k) => keys.includes(k));
}

function parseResult(value: unknown): BatchResult | null {
  if (!isRecord(value) || !hasOnly(value, ['correct', 'total', 'mode', 'time'])) return null;
  const { correct, total, mode, time } = value;
  if (!isCount(total, BATCH_LIMITS.count) || total === 0) return null;
  if (!isCount(correct, total)) return null;
  if (!RESULT_MODES.includes(mode as ResultMode)) return null;
  if (time !== undefined && !isCount(time, BATCH_LIMITS.seconds)) return null;
  const result: BatchResult = { correct, total, mode: mode as ResultMode };
  if (time !== undefined) result.time = time as number;
  return result;
}

function parseAnswer(value: unknown, now: number): BatchAnswer | null {
  if (!isRecord(value) || !hasOnly(value, ['item', 'right', 'at'])) return null;
  const { item, right, at } = value;
  if (!isItemKey(item) || typeof right !== 'boolean' || !isTime(at, now)) return null;
  return { item, right, at };
}

function parseGame(value: unknown, now: number): BatchGame | null {
  const keys = [
    'id',
    'game',
    'variant',
    'started',
    'finished',
    'result',
    'seconds',
    'answers',
    'practised',
  ];
  if (!isRecord(value) || !hasOnly(value, keys)) return null;
  const { id, game, variant, started, finished, result, seconds, answers, practised } = value;
  if (!isBatchId(id) || !GAME_IDS.includes(game as GameId)) return null;
  if (variant !== undefined && (typeof variant !== 'string' || !VARIANT_PATTERN.test(variant)))
    return null;
  if (variant !== undefined && variant.length > 20) return null;
  if (!isTime(started, now) || typeof finished !== 'boolean') return null;
  if (seconds !== undefined && !isCount(seconds, BATCH_LIMITS.seconds)) return null;
  if (!Array.isArray(answers) || answers.length > BATCH_LIMITS.answersPerGame) return null;
  if (!Array.isArray(practised) || practised.length > BATCH_LIMITS.practisedPerGame) return null;
  if (!practised.every(isItemKey)) return null;
  const parsedAnswers = answers.map((a) => parseAnswer(a, now));
  if (parsedAnswers.some((a) => a === null)) return null;
  let parsedResult: BatchResult | undefined;
  if (result !== undefined) {
    const r = parseResult(result);
    if (!r) return null;
    parsedResult = r;
  }
  // A result belongs to a finished game, and a finished game that is scored has one.
  if (parsedResult && !finished) return null;
  const parsed: BatchGame = {
    id,
    game: game as GameId,
    started,
    finished,
    answers: parsedAnswers as BatchAnswer[],
    practised: [...practised],
  };
  if (variant !== undefined) parsed.variant = variant;
  if (parsedResult) parsed.result = parsedResult;
  if (seconds !== undefined) parsed.seconds = seconds;
  return parsed;
}

/**
 * The batch in `value` (parsed JSON), or null when anything in it is not
 * what the app sends: unknown keys, games or items, times outside the
 * window, too many entries. Nothing is half accepted.
 */
export function parseBatch(value: unknown, now: number): ResultsBatch | null {
  if (!isRecord(value) || !hasOnly(value, ['version', 'id', 'games'])) return null;
  const { version, id, games } = value;
  if (version !== 1 || !isBatchId(id)) return null;
  if (!Array.isArray(games) || games.length === 0 || games.length > BATCH_LIMITS.games) return null;
  const parsed = games.map((g) => parseGame(g, now));
  if (parsed.some((g) => g === null)) return null;
  const list = parsed as BatchGame[];
  if (new Set(list.map((g) => g.id)).size !== list.length) return null;
  return { version: 1, id, games: list };
}

/** A random id for a batch or a game (URL-safe, 22 characters). */
export function randomId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

/** `YYYY-MM` of an ISO time (UTC): the history file a game goes to. */
export const monthOf = (iso: string): string => iso.slice(0, 7);
