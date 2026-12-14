/**
 * A practice page's state (accounts plan, A13, F4): the round played and its
 * end. What waits and the choice are in `practice.ts`.
 */
import type { Word } from '#lib/content/types.js';
import { itemLabel } from '#lib/games/practice.js';
import type { ProgressSubject } from '#lib/progress/summary.js';
import type { GameResult } from '#lib/results.js';
import type { Grade } from '#lib/routes.js';
import { hasPractice, improvedSince, startPractice, type PracticeRun } from './practice.js';

/** The end of a practice round: its result, what got better (named), and whether more waits. */
export interface PracticeEnd {
  result: GameResult;
  better: string[];
  more: boolean;
}

/**
 * A practice page's state: the round played (`run`, a new object for every
 * round, so `{#key}` remounts the game), and its end once the game reports it.
 */
export function practiceSession(grade: Grade, subject: ProgressSubject, words?: readonly Word[]) {
  let run = $state.raw(startPractice(grade, subject, words));
  let end = $state.raw<PracticeEnd | null>(null);
  return {
    get run(): PracticeRun {
      return run;
    },
    get end(): PracticeEnd | null {
      return end;
    },
    /** The game ended (it has recorded itself: the progress shown has its answers). */
    finish(result: GameResult): void {
      end = {
        result,
        better: improvedSince(grade, run)
          .map((k) => itemLabel(k, words ?? []))
          .filter((l): l is string => l !== null),
        more: hasPractice(grade, subject, words),
      };
    },
    /** Another round, chosen from the progress as it is now. */
    again(): void {
      run = startPractice(grade, subject, words);
      end = null;
    },
  };
}
