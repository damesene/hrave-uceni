/**
 * A garden round's page state (accounts plan, F6b): the watering round
 * (across the grade's subjects, "Garden v2") or one weed's question, and the
 * variant it is recorded with. The games record themselves (one results
 * batch); the wallet shown fills the can or pulls the weed from those games
 * alone. A watering round ends on the world (`wateringEnd`); a weed's
 * question shows its end (`weedEnd`).
 */
import type { Word } from '#lib/content/types.js';
import { GARDEN_VARIANT, weedVariant } from '#lib/garden/practice.js';
import type { GameResult } from '#lib/results.js';
import type { Grade } from '#lib/routes.js';
import { startWatering, startWeed, weedEnd, type GardenEnd, type WeedShown } from './garden.js';

/** The watering round ("💧 Zalít"): its questions chosen once, at the start. */
export const wateringSession = (grade: Grade, words?: readonly Word[]) => ({
  run: startWatering(grade, words),
  variant: GARDEN_VARIANT,
});

/** One weed's question (recorded with the weed it pulls), and its end once the game reports it. */
export function weedSession(weed: Pick<WeedShown, 'area' | 'col' | 'row' | 'item'>) {
  const run = startWeed(weed.item);
  let end = $state.raw<GardenEnd | null>(null);
  return {
    run,
    variant: weedVariant(weed),
    get end(): GardenEnd | null {
      return end;
    },
    finish(result: GameResult): void {
      end = weedEnd(result);
    },
  };
}
