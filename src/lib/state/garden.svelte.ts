/**
 * A garden round's page state (accounts plan, F6b): a watering round of a
 * subject or one weed's question, the variant it is recorded with, and its
 * end once the game reports it. The game records itself (one results
 * batch); the wallet shown waters the garden or pulls the weed from that
 * game alone, so the page only shows what happened (`gardenEnd`).
 */
import type { Word } from '#lib/content/types.js';
import { GARDEN_VARIANT, WEED_VARIANT } from '#lib/garden/practice.js';
import type { ItemKey } from '#lib/progress/items.js';
import type { ProgressSubject } from '#lib/progress/summary.js';
import type { GameResult } from '#lib/results.js';
import type { Grade } from '#lib/routes.js';
import { gardenEnd, startWatering, startWeed, type GardenEnd, type GardenRun } from './garden.js';

export function gardenSession(
  grade: Grade,
  subject: ProgressSubject,
  weed: string | null,
  words?: readonly Word[],
) {
  const run: GardenRun = weed
    ? startWeed(grade, weed as ItemKey)
    : startWatering(grade, subject, words);
  let end = $state.raw<GardenEnd | null>(null);
  return {
    run,
    /** `english:quiz:garden`, or `...:garden-weed` for a weed's question. */
    variant: weed ? WEED_VARIANT : GARDEN_VARIANT,
    get end(): GardenEnd | null {
      return end;
    },
    finish(result: GameResult): void {
      end = gardenEnd(run, result);
    },
  };
}
