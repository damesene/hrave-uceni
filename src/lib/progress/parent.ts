/**
 * What the parent view shows (accounts plan, A19, F3), computed in the
 * browser from the files the month request brings: what goes wrong, math
 * facts grouped by pattern, the last 30 days, known words per week. Pure.
 */
import { effectiveLevel, MAX_LEVEL } from './apply.js';
import { isDue } from './review.js';
import type {
  HistoryFile,
  HistoryGame,
  ItemProgress,
  ParentAction,
  ProgressFile,
} from './files.js';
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

/** The direction as a short tag in a row ("č→a"), explained once by `DIRECTION_LEGEND`. */
export const DIRECTION_TAGS: Record<EnglishDirection, string> = {
  'cs-en': 'č→a',
  'en-cs': 'a→č',
  say: '🎤 vyslovit',
};
export const DIRECTION_LEGEND = 'č→a z češtiny do angličtiny · a→č z angličtiny do češtiny';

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

/** `nejde mi` (level 1) or due again ("zopakovat": known, past its review interval, `isDue`). */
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
    const level = effectiveLevel(value, now);
    const kind: StruggleKind | null = level === 1 ? 'struggling' : isDue(value, now) ? 'due' : null;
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

/** A group of rows in "Co nejde": an English unit, a math pattern, a clock. */
export interface StruggleGroup {
  /** `en:<unit>`, `math:<pattern>`, `clock:<variant>`. */
  id: string;
  subject: 'english' | 'math' | 'world';
  title: string;
  items: Struggle[];
  /** Math: answers to every fact of the pattern (not only those listed), "6 chyb z 9". */
  answers?: { right: number; wrong: number };
}

const worstFirst = (a: StruggleGroup, b: StruggleGroup) => {
  const struggling = (g: StruggleGroup) => g.items.filter((s) => s.kind === 'struggling').length;
  const wrong = (g: StruggleGroup) => g.items.reduce((n, s) => n + s.w, 0);
  return struggling(b) - struggling(a) || wrong(b) - wrong(a) || a.title.localeCompare(b.title);
};

/**
 * "Co nejde" grouped: English by unit (`unitOf`: the first unit a word is
 * in; a word no unit has any more goes under "Ostatní slovíčka"), math by
 * pattern, the clock by kind of clock; groups worst first (most items at
 * "nejde mi", then most wrong answers), rows inside as `struggles` sorts.
 */
export function struggleGroups(
  progress: Pick<ProgressFile, 'items'>,
  list: readonly Struggle[],
  unitOf: (wordId: string) => { id: string; name: string } | undefined,
): StruggleGroup[] {
  const groups = new Map<string, StruggleGroup>();
  const add = (id: string, subject: StruggleGroup['subject'], title: string, s: Struggle) => {
    let group = groups.get(id);
    if (!group) groups.set(id, (group = { id, subject, title, items: [] }));
    group.items.push(s);
  };
  for (const s of list) {
    const item = s.item;
    if (item.kind === 'en') {
      const unit = unitOf(item.wordId);
      add(`en:${unit?.id ?? '-'}`, 'english', unit?.name ?? 'Ostatní slovíčka', s);
    } else if (item.kind === 'math') {
      const pattern = mathPattern(item.a, item.op, item.b);
      add(`math:${pattern}`, 'math', MATH_PATTERN_NAMES[pattern], s);
    } else add(`clock:${item.variant}`, 'world', CLOCK_VARIANT_WORDS[item.variant], s);
  }
  for (const group of mathGroups(progress, [...list])) {
    const g = groups.get(`math:${group.pattern}`);
    if (g) g.answers = { right: group.right, wrong: group.wrong };
  }
  return [...groups.values()].sort(worstFirst);
}

/** Rows shown before "Zobrazit všech N", per subject. */
export const ROWS_SHOWN = 15;

/**
 * How many rows of each group show: the first `budget` rows of the subject
 * open, in group order (a group past the budget shows only its header); a
 * group the parent opened or closed keeps that (all its rows or none), and
 * `all` ("Zobrazit všech") opens every group not closed.
 */
export function shownRows(
  groups: readonly StruggleGroup[],
  toggled: Readonly<Record<string, boolean>>,
  all: boolean,
  budget = ROWS_SHOWN,
): Record<string, number> {
  const shown: Record<string, number> = {};
  let left = budget;
  for (const g of groups) {
    const n = g.items.length;
    if (g.id in toggled) shown[g.id] = toggled[g.id] ? n : 0;
    else if (all) shown[g.id] = n;
    else shown[g.id] = Math.min(n, Math.max(0, left));
    left -= n;
  }
  return shown;
}

/**
 * The child's calendar day of a time, `YYYY-MM-DD`, in `timeZone` (the
 * device's when left out). History files are named by UTC day (as stored);
 * everything the parent sees (the calendar, the history's days, "today",
 * last seen, the weeks) uses this one helper, so a game at 0:30 in Prague
 * shows on that day.
 */
export function localDay(at: string | number | Date, timeZone?: string): string {
  const date = at instanceof Date ? at : new Date(at);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

/** Calendar days from `from` to `to` (`YYYY-MM-DD`; 0: the same day). */
function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

/** Czech "před N dny / týdny / měsíci" (instrumental plural is the same from 2 on). */
export function lastSeen(at: string | undefined, now: Date, timeZone?: string): string {
  if (!at) return 'zatím ne';
  const days = daysBetween(localDay(at, timeZone), localDay(now, timeZone));
  if (days <= 0) return 'dnes';
  if (days === 1) return 'včera';
  if (days < 7) return `před ${days} dny`;
  if (days < 14) return 'před týdnem';
  if (days < 60) return `před ${Math.floor(days / 7)} týdny`;
  const months = Math.floor(days / 30);
  return months < 2 ? 'před měsícem' : `před ${months} měsíci`;
}

/** The calendar day `n` days before `day` (`YYYY-MM-DD`; negative: after). */
export function dayBefore(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
}

/** The child's days with a game in the loaded history files (local days). */
export function playedDays(days: readonly HistoryFile[], timeZone?: string): string[] {
  const set = new Set<string>();
  for (const h of days) for (const g of h.games) set.add(localDay(g.started, timeZone));
  return [...set].sort();
}

/** The last `count` days up to `today` (local days), oldest first, each played or not. */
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

/** Games and seconds played on the local days from `from` on (the last 30 days' totals). */
export function totals(
  days: readonly HistoryFile[],
  from: string,
  timeZone?: string,
): { games: number; seconds: number } {
  let games = 0;
  let seconds = 0;
  for (const h of days)
    for (const g of h.games) {
      if (localDay(g.started, timeZone) < from) continue;
      games++;
      seconds += g.seconds ?? 0;
    }
  return { games, seconds };
}

/** A local day of the history: its games and the parent's changes, in time order. */
export interface LocalHistoryDay {
  day: string;
  games: HistoryGame[];
  actions: ParentAction[];
}

/**
 * The loaded history files regrouped by the child's local day, newest day
 * first (a UTC file can hold two local days, and a local day two files).
 */
export function localHistory(days: readonly HistoryFile[], timeZone?: string): LocalHistoryDay[] {
  const byDay = new Map<string, LocalHistoryDay>();
  const of = (day: string) => {
    let entry = byDay.get(day);
    if (!entry) byDay.set(day, (entry = { day, games: [], actions: [] }));
    return entry;
  };
  for (const h of days) {
    for (const g of h.games) of(localDay(g.started, timeZone)).games.push(g);
    for (const a of h.actions ?? []) of(localDay(a.at, timeZone)).actions.push(a);
  }
  const order = <T>(list: T[], at: (x: T) => string) =>
    list.sort((x, y) => (at(x) < at(y) ? -1 : at(x) > at(y) ? 1 : 0));
  return [...byDay.values()]
    .map((d) => ({
      ...d,
      games: order(d.games, (g) => g.started),
      actions: order(d.actions, (a) => a.at),
    }))
    .sort((a, b) => (a.day < b.day ? 1 : -1));
}

/**
 * The UTC history files (by day name) that can hold games of the local days
 * from `from` to `to`: one day more on each side (time zones reach up to 14
 * hours either way).
 */
export const utcDaysFor = (from: string, to: string): [string, string] => [
  dayBefore(from, 1),
  dayBefore(to, -1),
];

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

/** The Monday of the week of `day` (`YYYY-MM-DD`). */
function monday(day: string): string {
  const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
  return dayBefore(day, (weekday + 6) % 7);
}

/**
 * "Vývoj": of the words known now ("umím", as on "Můj pokrok"), how many
 * were known at the end of each of the last `weeks` weeks (Monday to Sunday,
 * the child's local days; the last one is this week, up to now). Never a
 * comparison or a goal: the bars only grow as words are learnt.
 */
export function knownWordsByWeek(
  progress: Pick<ProgressFile, 'items'>,
  now: Date,
  weeks = 6,
  timeZone?: string,
): { start: string; known: number }[] {
  const ids = new Set<string>();
  for (const key of Object.keys(progress.items)) {
    const item = parseItem(key);
    if (item?.kind === 'en') ids.add(item.wordId);
  }
  const since: string[] = [];
  for (const id of ids) {
    if (wordLevel(progress, id, now.getTime()) < MAX_LEVEL) continue;
    const at = knownSince(progress, id);
    since.push(at ? localDay(at, timeZone) : '0000-00-00');
  }
  const thisWeek = monday(localDay(now, timeZone));
  return Array.from({ length: weeks }, (_, i) => {
    const start = dayBefore(thisWeek, 7 * (weeks - 1 - i));
    const end = dayBefore(start, -6);
    return { start, known: since.filter((d) => d <= end).length };
  });
}
