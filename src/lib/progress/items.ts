/**
 * Item keys (accounts plan, A9): every learnable thing has a stable key, the
 * same in the browser, the API and the files in R2. Pure, no imports, so
 * Pages Functions bundle it as it is.
 *
 * - English `en:<word id>:<direction>`: `en:jacket:cs-en` (shown in Czech,
 *   answered in English), `en-cs` the other way, `say` said into the
 *   microphone (Speech).
 * - Math facts `math:7+8`, `math:15-9` (a Pyramid cell counts as its fact).
 * - Clock `clock:<variant>:<task>:<kind>`: `clock:analog:to-words:quarter`.
 */

export const ENGLISH_DIRECTIONS = ['cs-en', 'en-cs', 'say'] as const;
export type EnglishDirection = (typeof ENGLISH_DIRECTIONS)[number];

export type MathOp = '+' | '-';

export const CLOCK_TASKS = ['to-clock', 'to-words'] as const;
export type ClockTask = (typeof CLOCK_TASKS)[number];
/** What kind of time a clock round asks: a whole hour, half, a quarter, any other 5 minutes. */
export const CLOCK_TIME_KINDS = ['hour', 'half', 'quarter', 'five'] as const;
export type ClockTimeKind = (typeof CLOCK_TIME_KINDS)[number];
export const CLOCK_VARIANTS = ['digital', 'analog'] as const;
export type ClockVariant = (typeof CLOCK_VARIANTS)[number];

/** A key of one learnable thing (`en:...`, `math:...`, `clock:...`). */
export type ItemKey = string;

/** The direction of an English answer from the primary language: Czech shown, English answered is `cs-en`. */
export const englishDirection = (primary: 'cs' | 'en'): EnglishDirection =>
  primary === 'cs' ? 'cs-en' : 'en-cs';

export const englishItem = (wordId: string, direction: EnglishDirection): ItemKey =>
  `en:${wordId}:${direction}`;

/** A math fact as written: `math:7+8`, `math:15-9`. */
export const mathItem = (a: number, op: MathOp, b: number): ItemKey => `math:${a}${op}${b}`;

export function clockTimeKind(minutes: number): ClockTimeKind {
  if (minutes === 0) return 'hour';
  if (minutes === 30) return 'half';
  if (minutes === 15 || minutes === 45) return 'quarter';
  return 'five';
}

export const clockItem = (variant: ClockVariant, task: ClockTask, minutes: number): ItemKey =>
  `clock:${variant}:${task}:${clockTimeKind(minutes)}`;

const WORD_ID = '[a-z0-9]+(?:-[a-z0-9]+)*';
const ITEM_PATTERN = new RegExp(
  [
    `en:${WORD_ID}:(?:${ENGLISH_DIRECTIONS.join('|')})`,
    'math:\\d{1,4}[+-]\\d{1,4}',
    `clock:(?:${CLOCK_VARIANTS.join('|')}):(?:${CLOCK_TASKS.join('|')}):(?:${CLOCK_TIME_KINDS.join('|')})`,
  ]
    .map((p) => `^${p}$`)
    .join('|'),
);

/** The longest key accepted (a word id has at most 60 characters in practice). */
export const MAX_ITEM_LENGTH = 80;

export const isItemKey = (value: unknown): value is ItemKey =>
  typeof value === 'string' && value.length <= MAX_ITEM_LENGTH && ITEM_PATTERN.test(value);

/**
 * `key.split(':')[n]` without making the array: the loops over every item
 * of a progress (the API counts them for unlocks) take a key's kind and id.
 */
export function keyPart(key: string, n: number): string | undefined {
  let start = 0;
  for (let k = 0; k < n; k++) {
    const colon = key.indexOf(':', start);
    if (colon < 0) return undefined;
    start = colon + 1;
  }
  const end = key.indexOf(':', start);
  return end < 0 ? key.slice(start) : key.slice(start, end);
}
