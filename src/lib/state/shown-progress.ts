/**
 * The progress on the menu cards (accounts plan, A11): stars of a game's best
 * result and a unit's "umím 6 z 10". Only logged in and in the account's
 * grade (games are recorded only there); otherwise undefined, so the cards
 * look exactly as without an account. Read from `account.shown`: no request.
 */
import type { GameId } from '#lib/progress/batch.js';
import type { ProgressFile } from '#lib/progress/files.js';
import { bestStars, unitKnown } from '#lib/progress/summary.js';
import { account } from './account.svelte.js';

/** The progress shown in `grade`, or null (logged out, another grade). */
export function gradeProgress(grade: string): ProgressFile | null {
  const progress = account.shown;
  return progress && progress.grade === grade ? progress : null;
}

/**
 * A game card's stars (0 to 3): the variant's (an English game's word set),
 * or the best of the variants a section card offers.
 */
export function cardStars(
  grade: string,
  game: GameId,
  variants?: readonly string[],
): number | undefined {
  const progress = gradeProgress(grade);
  return (progress && bestStars(progress, game, variants)) ?? undefined;
}

/** A unit card's words known of its words. */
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
