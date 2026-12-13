/**
 * The progress on the menu cards (accounts plan, A11): stars of a game's best
 * result in the grade and a unit's "umím 6 z 10". Only logged in (in any
 * grade: the account's progress is one for all, `inGrade` shows a grade's
 * part); logged out undefined, so the cards look exactly as without an
 * account. Read from `account.shown`: no request.
 */
import type { GameId } from '#lib/progress/batch.js';
import { bestStars, inGrade, unitKnown, type GradeProgress } from '#lib/progress/summary.js';
import { account } from './account.svelte.js';

/** The progress shown in `grade` (its best results and games, the shared items), or null logged out. */
export function gradeProgress(grade: string): GradeProgress | null {
  const progress = account.shown;
  return progress && inGrade(progress, grade);
}

/**
 * A game card's stars (0 to 3): the variant's (an English game's word set),
 * or the best of the variants a section card offers, in `grade`.
 */
export function cardStars(
  grade: string,
  game: GameId,
  variants?: readonly string[],
): number | undefined {
  const progress = gradeProgress(grade);
  return (progress && bestStars(progress, game, variants)) ?? undefined;
}

/** A unit card's words known of its words (a word known in another grade counts). */
export function unitProgress(
  grade: string,
  words: readonly { id: string }[],
): { known: number; total: number } | undefined {
  const progress = gradeProgress(grade);
  if (!progress) return undefined;
  return unitKnown(
    progress,
    words.map((w) => w.id),
    Date.now(),
  );
}
