/**
 * What the parent view shows (accounts plan, A19, F3), computed in the
 * browser from the files the month request brings: what goes wrong, math
 * facts grouped by pattern, the last 30 days, known words per week. Pure.
 */
import { currentLevel, MAX_LEVEL } from './apply.js';
import type { HistoryFile, ItemProgress, ProgressFile } from './files.js';
import {
  CLOCK_TASKS,
  CLOCK_TIME_KINDS,
  CLOCK_VARIANTS,
  ENGLISH_DIRECTIONS,
  type ClockTask,
  type ClockTimeKind,
  type ClockVariant,
  type EnglishDirection,
  type ItemKey,
  type MathOp,
} from './items.js';
import { wordLevel } from './summary.js';

export type ParsedItem =
  | { kind: 'en'; wordId: string; direction: EnglishDirection }
  | { kind: 'math'; a: number; op: MathOp; b: number }
  | { kind: 'clock'; variant: ClockVariant; task: ClockTask; time: ClockTimeKind };

/** The parts of an item key, or null for one the app does not write. */
export function parseItem(key: ItemKey): ParsedItem | null {
  const [kind, ...rest] = key.split(':');
  if (kind === 'en' && rest.length === 2) {
    const [wordId, direction] = rest;
    if ((ENGLISH_DIRECTIONS as readonly string[]).includes(direction))
      return { kind, wordId, direction: direction as EnglishDirection };
  }
  if (kind === 'math' && rest.length === 1) {
    const m = /^(\d+)([+-])(\d+)$/.exec(rest[0]);
    if (m) return { kind, a: Number(m[1]), op: m[2] as MathOp, b: Number(m[3]) };
  }
  if (kind === 'clock' && rest.length === 3) {
    const [variant, task, time] = rest;
    if (
      (CLOCK_VARIANTS as readonly string[]).includes(variant) &&
      (CLOCK_TASKS as readonly string[]).includes(task) &&
      (CLOCK_TIME_KINDS as readonly string[]).includes(time)
    )
      return {
        kind,
        variant: variant as ClockVariant,
        task: task as ClockTask,
        time: time as ClockTimeKind,
      };
  }
  return null;
}

/** An English item's direction in words, for a parent. */
export const DIRECTION_WORDS: Record<EnglishDirection, string> = {
  'cs-en': 'česky → anglicky',
  'en-cs': 'anglicky → česky',
  say: 'vyslovit',
};

export const CLOCK_VARIANT_WORDS: Record<ClockVariant, string> = {
  digital: 'Digitální hodiny',
  analog: 'Ručičkové hodiny',
};
export const CLOCK_TASK_WORDS: Record<ClockTask, string> = {
  'to-clock': 'nastavit čas na hodinách',
  'to-words': 'přečíst čas z hodin',
};
export const CLOCK_TIME_WORDS: Record<ClockTimeKind, string> = {
  hour: 'celé hodiny',
  half: 'půl',
  quarter: 'čtvrt a tři čtvrtě',
  five: 'po pěti minutách',
};

/**
 * The pattern of a math fact: addition or subtraction, and whether it goes
 * over ten (a carry: the ones add up to 10 or more, 7 + 8, 27 + 5; a borrow:
 * more ones taken than there are, 15 − 9, 42 − 17).
 */
export type MathPattern = 'add-carry' | 'add' | 'sub-borrow' | 'sub';

export function mathPattern(a: number, op: MathOp, b: number): MathPattern {
  if (op === '+') return (a % 10) + (b % 10) >= 10 ? 'add-carry' : 'add';
  return b % 10 > a % 10 ? 'sub-borrow' : 'sub';
}

export const MATH_PATTERNS: readonly MathPattern[] = ['sub-borrow', 'add-carry', 'sub', 'add'];
export const MATH_PATTERN_NAMES: Record<MathPattern, string> = {
  'add-carry': 'Sčítání přes desítku',
  add: 'Sčítání bez přechodu přes desítku',
  'sub-borrow': 'Odčítání přes desítku',
  sub: 'Odčítání bez přechodu přes desítku',
};

/** `nejde mi` (level 1) or due again (`připomenout`: known, not seen for 14 days). */
export type StruggleKind = 'struggling' | 'due';

export interface Struggle extends ItemProgress {
  key: ItemKey;
  item: ParsedItem;
  kind: StruggleKind;
}

/**
 * What goes wrong: the items at "nejde mi" and those due again, the ones
 * with most wrong answers first, then the ones seen last.
 */
export function struggles(progress: Pick<ProgressFile, 'items'>, now: number): Struggle[] {
  const list: Struggle[] = [];
  for (const [key, value] of Object.entries(progress.items)) {
    const item = parseItem(key);
    if (!item || value.l === 0) continue;
    const level = currentLevel(value, now);
    const kind: StruggleKind | null =
      level === 1 ? 'struggling' : value.l === MAX_LEVEL && level < MAX_LEVEL ? 'due' : null;
    if (kind) list.push({ ...value, key, item, kind });
  }
  return list.sort(
    (x, y) =>
      Number(x.kind === 'due') - Number(y.kind === 'due') ||
      y.w - x.w ||
      (y.t ?? '').localeCompare(x.t ?? ''),
  );
}

export interface MathGroup {
  pattern: MathPattern;
  /** Answers to every fact of the pattern (not only those listed): "6 chyb z 9". */
  right: number;
  wrong: number;
  items: Struggle[];
}

/** The math facts that go wrong, by pattern (only patterns with some), in `MATH_PATTERNS` order. */
export function mathGroups(progress: Pick<ProgressFile, 'items'>, list: Struggle[]): MathGroup[] {
  const groups = new Map<MathPattern, MathGroup>();
  for (const s of list) {
    if (s.item.kind !== 'math') continue;
    const pattern = mathPattern(s.item.a, s.item.op, s.item.b);
    let group = groups.get(pattern);
    if (!group) groups.set(pattern, (group = { pattern, right: 0, wrong: 0, items: [] }));
    group.items.push(s);
  }
  for (const [key, value] of Object.entries(progress.items)) {
    const item = parseItem(key);
    if (item?.kind !== 'math') continue;
    const group = groups.get(mathPattern(item.a, item.op, item.b));
    if (!group) continue;
    group.right += value.r;
    group.wrong += value.w;
  }
  return MATH_PATTERNS.flatMap((p) => groups.get(p) ?? []);
}

/** Calendar days between two times, local time (0: the same day). */
function daysBetween(then: Date, now: Date): number {
  const a = Date.UTC(then.getFullYear(), then.getMonth(), then.getDate());
  const b = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((b - a) / 86_400_000);
}

/** Czech "před N dny / týdny / měsíci" (instrumental plural is the same from 2 on). */
export function lastSeen(at: string | undefined, now: Date): string {
  if (!at) return 'zatím ne';
  const days = daysBetween(new Date(at), now);
  if (days <= 0) return 'dnes';
  if (days === 1) return 'včera';
  if (days < 7) return `před ${days} dny`;
  if (days < 14) return 'před týdnem';
  if (days < 60) return `před ${Math.floor(days / 7)} týdny`;
  const months = Math.floor(days / 30);
  return months < 2 ? 'před měsícem' : `před ${months} měsíci`;
}

/** `YYYY-MM-DD` of the UTC day `n` days before `day`. */
export function dayBefore(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
}

/** The last `count` days (UTC, as history files are named), oldest first, each played or not. */
export function lastDays(
  played: readonly string[],
  today: string,
  count = 30,
): { day: string; played: boolean }[] {
  const set = new Set(played);
  return Array.from({ length: count }, (_, i) => {
    const day = dayBefore(today, count - 1 - i);
    return { day, played: set.has(day) };
  });
}

/** Games and seconds played on the days from `from` on (the last 30 days' totals). */
export function totals(
  days: readonly HistoryFile[],
  from: string,
): { games: number; seconds: number } {
  let games = 0;
  let seconds = 0;
  for (const h of days) {
    if (h.day < from) continue;
    games += h.games.length;
    seconds += h.games.reduce((n, g) => n + (g.seconds ?? 0), 0);
  }
  return { games, seconds };
}

/** "3 h 20 min", "45 min", "méně než minuta". */
export function durationWords(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  if (minutes < 1) return seconds > 0 ? 'méně než minuta' : '0 min';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h === 0 ? `${m} min` : m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/**
 * When a word known now became known: the latest `k` of its played
 * directions (a word is known once every direction is), or its last answer
 * for an item without `k`.
 */
function knownSince(progress: Pick<ProgressFile, 'items'>, wordId: string): string | undefined {
  let since: string | undefined;
  for (const direction of ENGLISH_DIRECTIONS) {
    const item = progress.items[`en:${wordId}:${direction}`];
    if (!item || item.l === 0) continue;
    const at = item.k ?? item.t;
    if (at && (!since || at > since)) since = at;
  }
  return since;
}

/** Monday 0:00 of the week of `now`, local time. */
function monday(now: Date): Date {
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  day.setDate(day.getDate() - ((day.getDay() + 6) % 7));
  return day;
}

/**
 * "Vývoj": of the words known now ("umím", as on "Můj pokrok"), how many
 * were known at the end of each of the last `weeks` weeks (Monday to Sunday,
 * local time; the last one is this week, up to now). Never a comparison or a
 * goal: the bars only grow as words are learnt.
 */
export function knownWordsByWeek(
  progress: Pick<ProgressFile, 'items'>,
  now: Date,
  weeks = 6,
): { start: Date; known: number }[] {
  const ids = new Set<string>();
  for (const key of Object.keys(progress.items)) {
    const item = parseItem(key);
    if (item?.kind === 'en') ids.add(item.wordId);
  }
  const since: number[] = [];
  for (const id of ids) {
    if (wordLevel(progress, id, now.getTime()) < MAX_LEVEL) continue;
    const at = knownSince(progress, id);
    since.push(at ? Date.parse(at) : 0);
  }
  const thisWeek = monday(now);
  return Array.from({ length: weeks }, (_, i) => {
    const start = new Date(thisWeek);
    start.setDate(start.getDate() - 7 * (weeks - 1 - i));
    const end = new Date(start);
    end.setDate(end.getDate() + 7);
    const until = Math.min(end.getTime(), now.getTime());
    return { start, known: since.filter((t) => t <= until).length };
  });
}
