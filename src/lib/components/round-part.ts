/**
 * One question of a mixed round (the garden's watering, "Garden v2"): a
 * game played for a single question inside a host that plays several games
 * in one round (`WateringRound.svelte`). The host owns what belongs to the
 * round: the recording (one game per subject, sent once at its end), the
 * timer and the progress strip of every question; the game shows the strip
 * with the round's results before it, records through `record` and reports
 * its one question with `onfinish`.
 */
import type { RoundResult } from '#lib/progress.js';
import type { GameRecorder } from '#lib/state/recorder.js';

export interface RoundPart {
  /** This question's recorder (`questionRecorder`): its subject's game, the end left to the host. */
  record: GameRecorder;
  /** The round's results before this question (the strip's first pills). */
  results: readonly RoundResult[];
  /** Questions in the round (the strip's length). */
  count: number;
}

/** The strip a game shows: the round's pills before its own, or its own alone. */
export function partStrip(
  part: RoundPart | undefined,
  own: readonly RoundResult[],
  count: number,
  current: number,
): { results: RoundResult[]; count: number; current: number } {
  if (!part) return { results: [...own], count, current };
  return {
    results: [...part.results, ...own],
    count: part.count,
    current: part.results.length + current,
  };
}
