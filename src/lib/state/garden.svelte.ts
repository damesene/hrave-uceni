/**
 * A garden round's page state (accounts plan, F6b): a watering round of a
 * subject or one weed's question, and its end once the game reports it.
 * What is chosen and what the end does to the garden are in `garden.ts`.
 */
import type { Word } from '#lib/content/types.js';
import type { ProgressSubject } from '#lib/progress/summary.js';
import type { GameResult } from '#lib/results.js';
import type { Grade } from '#lib/routes.js';
import {
  finishGardenRun,
  startWatering,
  startWeed,
  type GardenEnd,
  type GardenRun,
} from './garden.js';

export function gardenSession(
  grade: Grade,
  subject: ProgressSubject,
  weed: string | null,
  words?: readonly Word[],
) {
  const run: GardenRun = (weed && startWeed(grade, weed)) || startWatering(grade, subject, words);
  let end = $state.raw<GardenEnd | null>(null);
  return {
    run,
    get end(): GardenEnd | null {
      return end;
    },
    /** The game ended (it has recorded itself: the progress shown lists it). */
    finish(result: GameResult): void {
      end = finishGardenRun(grade, run, result);
    },
  };
}
