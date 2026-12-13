/**
 * "Procvičit, co mi nejde" in the app (accounts plan, A13, F4): what waits
 * per subject and a practice round, read from the progress shown
 * (`account.shown`, so no request), and what got better at its end. The
 * choice itself is the pure `choosePractice` (`#lib/progress/practice.js`),
 * over the account's items that belong to the grade's content (`playableIn`):
 * a word learnt in another grade is practised here if this grade has it.
 * Only logged in; logged out there is no practice.
 */
import { redirect } from '@sveltejs/kit';
import type { Word } from '#lib/content/types.js';
import { gradeHasSubject, gradeSubjects, gradeVariants } from '#lib/curriculum/index.js';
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
 * The grade's content, as a test on item keys: an English word it has (when
 * the words are known; without them, any word of a grade with English), a
 * clock it enables, any math fact of a grade with math (every grade's math
 * reaches 100 in its settings). The account's items are one for all grades;
 * this picks what a grade's pages count, practise and weed.
 */
export function playableIn(grade: Grade, words?: readonly Word[]): Playable {
  const ids = words && new Set(words.map((w) => w.id));
  const english = gradeHasSubject(grade, 'english');
  const math = gradeHasSubject(grade, 'math');
  const clocks = gradeVariants(grade, 'world', 'clock');
  return (key) => {
    if (key.startsWith('en:')) return english && (!ids || ids.has(key.split(':')[1]));
    if (key.startsWith('clock:')) return clocks.includes(key.split(':')[1]);
    if (key.startsWith('math:')) return math;
    return false;
  };
}

/** What waits per subject of the grade, in the grade's order (zeros left out); null logged out. */
export function waitingIn(
  grade: Grade,
  words?: readonly Word[],
): { subject: ProgressSubject; count: number }[] | null {
  const progress = gradeProgress(grade);
  if (!progress) return null;
  const counts = practiceCounts(progress, Date.now(), playableIn(grade, words));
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

/** A practice page's guard (its load): logged out, the grade; nothing to practise, "Můj pokrok". */
export function requirePractice(
  grade: Grade,
  subject: ProgressSubject,
  words?: readonly Word[],
): void {
  if (!gradeProgress(grade)) redirect(307, routes.gradeHome(grade));
  if (!hasPractice(grade, subject, words)) redirect(307, routes.me(grade));
}
