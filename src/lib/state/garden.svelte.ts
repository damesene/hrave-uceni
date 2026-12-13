/**
 * A garden round's page state (accounts plan, F6b): the watering round
 * (across the grade's subjects, "Garden v2") or one weed's question, the
 * variant it is recorded with, and its end once the round reports it. The
 * games record themselves (one results batch); the wallet shown waters the
 * garden or pulls the weed from those games alone, so the page only shows
 * what happened (`gardenEnd`).
 */
import type { Word } from '#lib/content/types.js';
import { GARDEN_VARIANT, WEED_VARIANT } from '#lib/garden/practice.js';
import type { ItemKey } from '#lib/progress/items.js';
import type { GameResult } from '#lib/results.js';
import type { Grade } from '#lib/routes.js';
import { gardenEnd, startWatering, startWeed, type GardenEnd, type GardenRun } from './garden.js';

function session<R extends GardenRun>(run: R, variant: string) {
  let end = $state.raw<GardenEnd | null>(null);
  return {
    run,
    /** `english:quiz:garden`, or `...:garden-weed` for a weed's question. */
    variant,
    get end(): GardenEnd | null {
      return end;
    },
    finish(result: GameResult): void {
      end = gardenEnd(run, result);
    },
  };
}

/** The watering round ("💧 Zalít"): its questions chosen once, at the start. */
export const wateringSession = (grade: Grade, words?: readonly Word[]) =>
  session(startWatering(grade, words), GARDEN_VARIANT);

/** One weed's question. */
export const weedSession = (grade: Grade, weed: string) =>
  session(startWeed(grade, weed as ItemKey), WEED_VARIANT);
