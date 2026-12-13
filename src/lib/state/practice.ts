/**
 * "Procvičit, co mi nejde" in the app (accounts plan, A13, F4): what waits
 * per subject and a practice round, read from the progress shown
 * (`account.shown`, so no request), and what got better at its end. The
 * choice itself is the pure `choosePractice` (`#lib/progress/practice.js`).
 * Only logged in and in the account's grade; logged out there is no practice.
 */
import { redirect } from '@sveltejs/kit';
import type { Word } from '#lib/content/types.js';
import { gradeSubjects, gradeVariants } from '#lib/curriculum/index.js';
import type { ItemKey } from '#lib/progress/items.js';
import {
  choosePractice,
  improvedItems,
  levelsOf,
  practiceCounts,
  type Playable,
  type PracticeItem,
} from '#lib/progress/practice.js';
import type { ProgressSubject } from '#lib/progress/summary.js';
import { routes, type Grade } from '#lib/routes.js';
import { gradeProgress } from './shown-progress.js';

/**
 * What the grade can play: an English word it has (when the words are
 * known; "Můj pokrok" counts without them), a clock it enables; any math fact.
 */
export function playableIn(grade: Grade, words?: readonly Word[]): Playable {
  const ids = words && new Set(words.map((w) => w.id));
  const clocks = gradeVariants(grade, 'world', 'clock');
  return (key) => {
    if (key.startsWith('en:')) return !ids || ids.has(key.split(':')[1]);
    if (key.startsWith('clock:')) return clocks.includes(key.split(':')[1]);
    return true;
  };
}

/** What waits per subject of the grade, in the grade's order (zeros left out); null logged out. */
export function waitingIn(grade: Grade): { subject: ProgressSubject; count: number }[] | null {
  const progress = gradeProgress(grade);
  if (!progress) return null;
  const counts = practiceCounts(progress, Date.now(), playableIn(grade));
  return gradeSubjects(grade)
    .map((s) => ({ subject: s.id, count: counts[s.id] }))
    .filter((w) => w.count > 0);
}

/** The items of a practice round and their levels before it. */
export interface PracticeRun {
  items: PracticeItem[];
  before: Record<ItemKey, number>;
}

/** A new practice round of `subject` (empty when nothing waits or logged out). */
export function startPractice(
  grade: Grade,
  subject: ProgressSubject,
  words?: readonly Word[],
): PracticeRun {
  const progress = gradeProgress(grade);
  const now = Date.now();
  if (!progress) return { items: [], before: {} };
  const items = choosePractice(progress, subject, now, Math.random, playableIn(grade, words));
  return {
    items,
    before: levelsOf(
      progress,
      items.map((i) => i.play),
      now,
    ),
  };
}

/** The items a finished round moved up (its game is already in the progress shown). */
export function improvedSince(grade: Grade, run: PracticeRun): ItemKey[] {
  const progress = gradeProgress(grade);
  return progress ? improvedItems(run.before, progress, Date.now()) : [];
}

/** Whether `subject` has something to practise now. */
export function hasPractice(
  grade: Grade,
  subject: ProgressSubject,
  words?: readonly Word[],
): boolean {
  const progress = gradeProgress(grade);
  return !!progress && practiceCounts(progress, Date.now(), playableIn(grade, words))[subject] > 0;
}

/**
 * A practice page's guard (its load): logged out, the grade; nothing to
 * practise (or another grade than the account's), "Můj pokrok".
 */
export function requirePractice(
  grade: Grade,
  subject: ProgressSubject,
  words?: readonly Word[],
): void {
  if (!gradeProgress(grade)) redirect(307, routes.gradeHome(grade));
  if (!hasPractice(grade, subject, words)) redirect(307, routes.me(grade));
}
