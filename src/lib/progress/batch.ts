/**
 * The results batch (accounts plan, A2): what the browser queues while a
 * logged-in child plays and sends at the end of a game (at most every 2
 * minutes) or on page hide. The API validates it strictly with
 * `parseBatch`; nothing in it names the user (the session cookie does).
 * Each game names the grade it was played in (an account has no grade).
 */
import { MAX_CHANGES, parseChange, type Change } from '../economy/changes.js';
import { MAX_ACTIVE_TRICKS, SCENE_SLOTS, WEAR_SLOTS } from '../nest/catalogue.js';
import { isRecordedGrade } from './grades.js';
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
  /**
   * What the child answered, for a wrong answer in the games that know it
   * cheaply (F3: the parent's history shows it): the option chosen, the
   * number typed, the time set, what the microphone heard. At most
   * `MAX_GIVEN` characters; never on a right answer.
   */
  g?: string;
}

/** The longest given answer kept (`BatchAnswer.g`). */
export const MAX_GIVEN = 24;

/** A given answer as stored: trimmed, cut at `MAX_GIVEN`, control characters left out; undefined when empty. */
export function givenAnswer(value: string | number | null | undefined): string | undefined {
  if (value === null || value === undefined) return undefined;
  const chars = [...String(value)].filter((c) => c >= ' ' && c !== '\u007f');
  const text = chars.join('').trim();
  const cut = [...text].slice(0, MAX_GIVEN).join('').trim();
  return cut === '' ? undefined : cut;
}

/**
 * One game played, or the part of it played since the last send: the same
 * `id` may come again with more answers, and the API merges them.
 */
export interface BatchGame {
  /** Made by the browser for each game played. */
  id: string;
  game: GameId;
  /** The grade it was played in (`RECORDED_GRADES`): its best results and its garden. */
  grade: string;
  /** The variant played (`addition`, `analog`), when the game has variants. */
  variant?: string;
  /** When the game started (ISO time); its history day. */
  started: string;
  /** The game reached its end (its result is known). */
  finished: boolean;
  result?: BatchResult;
  /** Seconds played, at the end. */
  seconds?: number;
  answers: BatchAnswer[];
  /** Items seen in Learn and Pexeso: practised, mastery unchanged. */
  practised: ItemKey[];
  /**
   * The device's offset from UTC in minutes (east positive: Prague in winter
   * 60) when the game started, so the API knows the child's local day (the
   * daily acorn cap and challenges, F6). Left out: UTC.
   */
  tz?: number;
  /**
   * The garden's mixed watering round this game is a part of (one game per
   * subject of the round, all in the same batch). A garden round counts for
   * nothing but its water (`earnBatch`), so nothing reads it beyond the record.
   */
  round?: string;
}

/**
 * What the owl wears and what stands in the nest (F6): free to change, so it
 * rides with the next batch instead of a request of its own. Item ids by
 * slot, null for an empty slot; the API keeps only owned items in their
 * slots (`normalizeNest`).
 */
export interface Arrangement {
  worn: Record<string, string | null>;
  placed: Record<string, string | null>;
  /** The active tricks in their order (round 2); left out by older pages. */
  tricks?: string[];
}

export interface ResultsBatch {
  version: 1;
  /** Made by the browser per send, so a batch sent twice is stored once. */
  id: string;
  /** May be empty when the batch carries only an arrangement or changes. */
  games: BatchGame[];
  /** The nest's arrangement, the last one made before the batch was sealed. */
  nest?: Arrangement;
  /**
   * Free changes of the garden (F6b: moving, pulling out, picking, giving
   * fruit), in the order made, applied after the batch's games.
   */
  changes?: Change[];
}

export const BATCH_LIMITS = {
  /** Bytes of the request body. */
  bytes: 64 * 1024,
  games: 50,
  /** Answers in one batch, all games together (the queue cuts batches at this). */
  answers: 300,
  answersPerGame: 300,
  practisedPerGame: 300,
  /** A finished game played longer than this is not believed. */
  seconds: 6 * 3600,
  /** Counts in a result. */
  count: 1000,
  /**
   * A time further back than this (a queue kept offline long, a device clock
   * set to 2000) or ahead of the server (a clock running fast) is taken as
   * the moment the API got it: never a reason to refuse a batch.
   */
  pastDays: 366,
  futureMinutes: 5,
} as const;

/** The widest offsets from UTC there are (minutes). */
export const TZ_LIMITS = { min: -12 * 60, max: 14 * 60 } as const;

const ID_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;
const VARIANT_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** A weed's question, by its cell (`garden/practice.ts`, `weedVariant`). */
const WEED_VARIANT = /^garden-weed-[a-z]{1,12}-\d-\d$/;
const ISO_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/;
const DAY_MS = 86_400_000;
const MINUTE_MS = 60_000;

/**
 * A variant the API takes (`addition`, `analog`, an English word set such as
 * `unit1`, a weed's question `garden-weed-flowerbed-0-1`).
 */
export const isVariant = (value: unknown): value is string =>
  typeof value === 'string' &&
  ((value.length <= 20 && VARIANT_PATTERN.test(value)) || WEED_VARIANT.test(value));

export const isBatchId = (value: unknown): value is string =>
  typeof value === 'string' && ID_PATTERN.test(value);

/**
 * An ISO time as `toISOString` writes it, or null when it is not one. A time
 * outside the window around `now` becomes `now` (a wrong device clock).
 */
function time(value: unknown, now: number): string | null {
  if (typeof value !== 'string' || !ISO_PATTERN.test(value)) return null;
  const t = Date.parse(value);
  if (!Number.isFinite(t)) return null;
  const inside =
    t >= now - BATCH_LIMITS.pastDays * DAY_MS && t <= now + BATCH_LIMITS.futureMinutes * MINUTE_MS;
  return inside ? new Date(t).toISOString() : new Date(now).toISOString();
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
  if (!isRecord(value) || !hasOnly(value, ['item', 'right', 'at', 'g'])) return null;
  const { item, right, at, g } = value;
  const when = time(at, now);
  if (!isItemKey(item) || typeof right !== 'boolean' || when === null) return null;
  const answer: BatchAnswer = { item, right, at: when };
  if (g !== undefined) {
    // Only on a wrong answer, and only as the app writes it.
    if (right || typeof g !== 'string' || givenAnswer(g) !== g) return null;
    answer.g = g;
  }
  return answer;
}

function parseGame(value: unknown, now: number): BatchGame | null {
  const keys = [
    'id',
    'game',
    'grade',
    'variant',
    'started',
    'finished',
    'result',
    'seconds',
    'answers',
    'practised',
    'tz',
    'round',
  ];
  if (!isRecord(value) || !hasOnly(value, keys)) return null;
  const {
    id,
    game,
    grade,
    variant,
    started,
    finished,
    result,
    seconds,
    answers,
    practised,
    tz,
    round,
  } = value;
  if (tz !== undefined && !isOffset(tz)) return null;
  if (round !== undefined && !isBatchId(round)) return null;
  if (!isBatchId(id) || !GAME_IDS.includes(game as GameId)) return null;
  if (!isRecordedGrade(grade)) return null;
  if (variant !== undefined && !isVariant(variant)) return null;
  const start = time(started, now);
  if (start === null || typeof finished !== 'boolean') return null;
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
    grade,
    started: start,
    finished,
    answers: parsedAnswers as BatchAnswer[],
    practised: [...practised],
  };
  if (variant !== undefined) parsed.variant = variant;
  if (parsedResult) parsed.result = parsedResult;
  if (seconds !== undefined) parsed.seconds = seconds;
  if (tz !== undefined) parsed.tz = tz as number;
  if (round !== undefined) parsed.round = round as string;
  return parsed;
}

/** An offset from UTC in whole minutes, inside the widest there are. */
export const isOffset = (value: unknown): value is number =>
  typeof value === 'number' &&
  Number.isSafeInteger(value) &&
  value >= TZ_LIMITS.min &&
  value <= TZ_LIMITS.max;

const isItemRef = (value: unknown): value is string | null =>
  value === null || (typeof value === 'string' && value.length > 0 && value.length <= 40);

function parseSlots(
  value: unknown,
  slots: readonly string[],
): Record<string, string | null> | null {
  if (!isRecord(value) || !hasOnly(value, slots)) return null;
  const out: Record<string, string | null> = {};
  for (const [slot, id] of Object.entries(value)) {
    if (!isItemRef(id)) return null;
    out[slot] = id;
  }
  return out;
}

/** The nest's arrangement in a batch, or null when it is not one. */
export function parseArrangement(value: unknown): Arrangement | null {
  if (!isRecord(value) || !hasOnly(value, ['worn', 'placed', 'tricks'])) return null;
  const worn = parseSlots(value.worn, WEAR_SLOTS);
  const placed = parseSlots(value.placed, SCENE_SLOTS);
  if (!worn || !placed) return null;
  if (value.tricks === undefined) return { worn, placed };
  const tricks = parseTricks(value.tricks);
  return tricks ? { worn, placed, tricks } : null;
}

/** Active tricks: 1 to `MAX_ACTIVE_TRICKS` item ids, each once. */
function parseTricks(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.length < 1 || value.length > MAX_ACTIVE_TRICKS) return null;
  if (!value.every((id) => isItemRef(id) && id !== null)) return null;
  return new Set(value).size === value.length ? [...(value as string[])] : null;
}

/**
 * The batch in `value` (parsed JSON), or null when anything in it is not
 * what the app sends: unknown keys, games or items, times that are not
 * times, too many entries. Nothing is half accepted. Times outside the
 * window are moved to `now`, never refused.
 */
export function parseBatch(value: unknown, now: number): ResultsBatch | null {
  if (!isRecord(value) || !hasOnly(value, ['version', 'id', 'games', 'nest', 'changes']))
    return null;
  const { version, id, games, nest, changes } = value;
  if (version !== 1 || !isBatchId(id)) return null;
  const arrangement = nest === undefined ? undefined : parseArrangement(nest);
  if (arrangement === null) return null;
  let parsedChanges: Change[] | undefined;
  if (changes !== undefined) {
    if (!Array.isArray(changes) || changes.length === 0 || changes.length > MAX_CHANGES)
      return null;
    const list = changes.map(parseChange);
    if (list.some((c) => c === null)) return null;
    parsedChanges = list as Change[];
  }
  if (!Array.isArray(games) || games.length > BATCH_LIMITS.games) return null;
  // Nothing at all is not a batch: games, or an arrangement or changes alone.
  if (games.length === 0 && !arrangement && !parsedChanges) return null;
  const parsed = games.map((g) => parseGame(g, now));
  if (parsed.some((g) => g === null)) return null;
  const list = parsed as BatchGame[];
  if (new Set(list.map((g) => g.id)).size !== list.length) return null;
  if (list.reduce((n, g) => n + g.answers.length, 0) > BATCH_LIMITS.answers) return null;
  const batch: ResultsBatch = { version: 1, id, games: list };
  if (arrangement) batch.nest = arrangement;
  if (parsedChanges) batch.changes = parsedChanges;
  return batch;
}

/** A random id for a batch or a game (URL-safe, 22 characters). */
export function randomId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

/** `YYYY-MM-DD` of an ISO time (UTC): the history file a game goes to. */
export const dayOf = (iso: string): string => iso.slice(0, 10);
