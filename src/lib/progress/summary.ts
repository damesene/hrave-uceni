/**
 * What "Můj pokrok" and the menu cards show of a grade's progress (accounts
 * plan, A11, A12). Pure: computed in the browser from the progress loaded at
 * the app start (and the games played since), never a request of its own.
 * The account's progress is one for every grade: a grade's pages see it
 * through `inGrade` (its own best results and recent games, the shared
 * items) and count the items of the grade's content (`include`).
 *
 * Mastery is shown in words, never numbers (A10): level 4 "umím", 2 and 3
 * "učím se" (3 is also a known item due again), 1 "nejde mi", 0 not played.
 */
import { effectiveLevel, MAX_LEVEL } from './apply.js';
import type { GameId } from './batch.js';
import type { GradeBest, ProgressFile, RecentGame } from './files.js';
import { ENGLISH_DIRECTIONS, keyPart, type ItemKey } from './items.js';

/** The account's progress as a grade's pages see it. */
export interface GradeProgress {
  /** Every item, of any grade (lookups by key; counts filter with an `InGrade`). */
  items: ProgressFile['items'];
  /** The grade's own best results. */
  best: GradeBest;
  /** The recent games played in the grade. */
  recent: RecentGame[];
}

/** The progress seen from `grade`: the shared items, the grade's best results and games. */
export function inGrade(progress: ProgressFile, grade: string): GradeProgress {
  return {
    items: progress.items,
    best: progress.best[grade] ?? {},
    recent: (progress.recent ?? []).filter((g) => g.gr === grade),
  };
}

export type Mastery = 'known' | 'learning' | 'struggling';

/** The words of a level; null for 0 (not played). */
export function mastery(level: number): Mastery | null {
  if (level >= MAX_LEVEL) return 'known';
  if (level >= 2) return 'learning';
  if (level === 1) return 'struggling';
  return null;
}

/**
 * Games whose done screen shows no stars (English Learn has no result):
 * their cards show none either, so a card never shows stars the child has
 * not seen.
 */
export const STARLESS_GAMES: readonly GameId[] = ['english:learn'];

/**
 * The stars of a game's best result in the grade (0 to 3, as `GameDone`
 * showed them; 0 when not played yet), or null for a game without stars.
 * With `variants`, the best of them: a card leading to a choice of variants
 * (Pyramids, the clock) shows the best of the variants it offers.
 */
export function bestStars(
  progress: Pick<GradeProgress, 'best'>,
  game: GameId,
  variants?: readonly string[],
): number | null {
  if (STARLESS_GAMES.includes(game)) return null;
  const keys = variants === undefined ? [game] : variants.map((v) => `${game}:${v}`);
  return Math.max(0, ...keys.map((k) => progress.best[k]?.stars ?? 0));
}

/**
 * A word's level: the lowest current level of the directions it was played
 * in (`cs-en`, `en-cs`, `say`), 0 when never played. So a word is known
 * ("umím") when every direction played is at 4: one played way round is
 * enough, a second way round played and not known yet makes it "učím se".
 */
export function wordLevel(
  progress: Pick<ProgressFile, 'items'>,
  wordId: string,
  now: number,
): number {
  let level = 0;
  for (const direction of ENGLISH_DIRECTIONS) {
    const item = progress.items[`en:${wordId}:${direction}`];
    if (!item || item.l === 0) continue;
    const l = effectiveLevel(item, now);
    level = level === 0 ? l : Math.min(level, l);
  }
  return level;
}

/** A unit card's "umím 6 z 10": words known of the unit's words. */
export function unitKnown(
  progress: Pick<ProgressFile, 'items'>,
  wordIds: readonly string[],
  now: number,
): { known: number; total: number } {
  const ids = [...new Set(wordIds)];
  const known = ids.filter((id) => wordLevel(progress, id, now) >= MAX_LEVEL).length;
  return { known, total: ids.length };
}

export const PROGRESS_SUBJECTS = ['english', 'math', 'world'] as const;
export type ProgressSubject = (typeof PROGRESS_SUBJECTS)[number];

/** Variants that are no game of the menus: their bests never count as stars won. */
const NOT_A_CARD: ReadonlySet<string> = new Set(['practice', 'garden', 'garden-weed']);

/**
 * The stars a subject's games have won in the grade ("Můj pokrok"): the sum
 * of the best stars of every game and variant of the menus (an English game
 * per word set), never practice or the garden's rounds, never a starless game.
 */
export function subjectStars(progress: Pick<GradeProgress, 'best'>, subject: string): number {
  let stars = 0;
  for (const [key, best] of Object.entries(progress.best)) {
    const [s, slug, variant] = key.split(':');
    if (s !== subject || !slug) continue;
    if (variant !== undefined && NOT_A_CARD.has(variant)) continue;
    if (STARLESS_GAMES.includes(`${s}:${slug}` as GameId)) continue;
    stars += best.stars ?? 0;
  }
  return stars;
}

export interface MasteryCounts {
  known: number;
  learning: number;
  struggling: number;
}

/**
 * Per subject, how many things the child knows, is learning and finds hard:
 * English by word (`wordLevel`, both directions together), math by fact
 * (`math:7+8`), the clock by kind of task (`clock:analog:to-words:quarter`).
 * With `include`, only the items it takes (a grade's content); without, all
 * (the shop's unlocks count the whole account).
 */
export function subjectCounts(
  progress: Pick<ProgressFile, 'items'>,
  now: number,
  include?: (key: ItemKey) => boolean,
): Record<ProgressSubject, MasteryCounts> {
  const counts = Object.fromEntries(
    PROGRESS_SUBJECTS.map((s) => [s, { known: 0, learning: 0, struggling: 0 }]),
  ) as Record<ProgressSubject, MasteryCounts>;
  const words = new Set<string>();
  // Keys, then each value: much faster than `Object.entries` over thousands of items.
  for (const key of Object.keys(progress.items)) {
    const item = progress.items[key];
    if (include && !include(key)) continue;
    const kind = keyPart(key, 0);
    if (kind === 'en') {
      words.add(keyPart(key, 1)!);
      continue;
    }
    const subject: ProgressSubject | null =
      kind === 'math' ? 'math' : kind === 'clock' ? 'world' : null;
    const m = subject && mastery(item.l === 0 ? 0 : effectiveLevel(item, now));
    if (subject && m) counts[subject][m]++;
  }
  for (const id of words) {
    const m = mastery(wordLevel(progress, id, now));
    if (m) counts.english[m]++;
  }
  return counts;
}

/** Monday 0:00 of the week of `now`, local time. */
export function weekStart(now: Date): Date {
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  day.setDate(day.getDate() - ((day.getDay() + 6) % 7));
  return day;
}

/**
 * "Tento týden": games played since Monday (local time) and the answers and
 * practised items in them. Only this week, never compared with another.
 */
export function thisWeek(
  progress: Pick<GradeProgress, 'recent'>,
  now: Date,
): { games: number; items: number } {
  const from = weekStart(now).getTime();
  const games = (progress.recent ?? []).filter((g) => Date.parse(g.at) >= from);
  return { games: games.length, items: games.reduce((n, g) => n + g.n, 0) };
}

/** The subject of the last game played (the owl dresses for it), or null. */
export function lastSubject(progress: Pick<GradeProgress, 'recent'>): ProgressSubject | null {
  const last = progress.recent?.at(-1);
  if (!last) return null;
  const subject = last.g.split(':')[0];
  return (PROGRESS_SUBJECTS as readonly string[]).includes(subject)
    ? (subject as ProgressSubject)
    : null;
}
