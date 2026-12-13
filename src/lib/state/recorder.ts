/**
 * Recording a game for a logged-in child (accounts plan, A9). Every game
 * makes one recorder during init and reports through it:
 *
 * - `recordAnswer(item, right, round, given?)` at the first-try judging
 *   point; a second call for the same round is ignored (first try only);
 *   `given` is what the child answered (kept for a wrong answer only, for
 *   the parent's history), where the game has it at hand;
 * - `recordPractice(item)` in Learn and Pexeso (mastery unchanged);
 * - `recordGame(result)` at the end; the results queue may send then.
 *
 * A game is recorded in the grade of the page it is played on (the URL's
 * `[grade]`: components never pick a grade), in any grade. Logged out every
 * call does nothing. Nothing here waits for the network: a game never
 * notices.
 */
import { page } from '$app/state';
import type { BatchResult, GameId } from '#lib/progress/batch.js';
import { isVariant, randomId } from '#lib/progress/batch.js';
import { isRecordedGrade } from '#lib/progress/grades.js';
import type { ItemKey } from '#lib/progress/items.js';
import { deviceOffset } from '#lib/economy/days.js';
import { canRecord, noteAward, queue } from './account.svelte.js';
import type { Run } from './results-queue.js';
import { timer } from './timer.svelte.js';

export interface GameRecorder {
  recordAnswer(
    item: ItemKey,
    right: boolean,
    round: number | string,
    given?: string | number,
  ): void;
  recordPractice(item: ItemKey): void;
  /** The game ended (null: a game without a result, such as Learn). */
  recordGame(result: BatchResult | null): void;
}

/**
 * `variant`: the variant played, or an English game's word set; one the API
 * would refuse (a word set id longer than 20 characters) is left out, so the
 * batch is never refused for it (the game is then recorded without it).
 * `round`: the mixed watering round the game is a part of (one game per
 * subject); its host ends every part, then sends once (`roundEnded`), so the
 * round is one batch: a part's `recordGame` does not send.
 */
export function gameRecorder(
  game: GameId,
  played?: string,
  { round }: { round?: string } = {},
): GameRecorder {
  const variant = isVariant(played) ? played : undefined;
  let run: Run | null = null;
  let answered = new Set<number | string>();
  let practised = new Set<ItemKey>();

  /** The grade of the page, when it is one a game is recorded in. */
  const grade = (): string | null => {
    const id = page.params.grade;
    return isRecordedGrade(id) ? id : null;
  };
  const recording = (): boolean => canRecord() && (run !== null || grade() !== null);

  function current(): Run {
    run ??= {
      id: randomId(),
      game,
      grade: grade()!,
      ...(variant === undefined ? {} : { variant }),
      started: new Date().toISOString(),
      tz: deviceOffset(),
      ...(round === undefined ? {} : { round }),
    };
    return run;
  }

  return {
    recordAnswer(item, right, round, given) {
      if (!recording() || answered.has(round)) return;
      answered.add(round);
      queue.answer(current(), item, right, given);
    },
    recordPractice(item) {
      if (!recording() || practised.has(item)) return;
      practised.add(item);
      queue.practise(current(), item);
    },
    recordGame(result) {
      if (!recording()) return noteAward(null);
      const played = current();
      queue.finish(played, result, result?.time ?? timer.seconds);
      // The acorns it brought, for the done screen ("+2" and the acorn), counted at once.
      noteAward(played.id);
      // "Play again" is a new game.
      run = null;
      answered = new Set();
      practised = new Set();
      if (round === undefined) void queue.gameEnded();
    },
  };
}

/** A mixed round's host ended all its parts (`gameRecorder(..., { round })`): they go in one batch. */
export function roundEnded(): void {
  if (canRecord()) void queue.gameEnded();
}

/**
 * One question of a mixed round as a game sees it (`RoundPart.record`): its
 * subject's recorder, its answers keyed by the question (so the same subject
 * asked twice keeps both first tries), the end left to the host.
 */
export function questionRecorder(subject: GameRecorder, question: number): GameRecorder {
  return {
    recordAnswer: (item, right, round, given) =>
      subject.recordAnswer(item, right, `${question}:${round}`, given),
    recordPractice: (item) => subject.recordPractice(item),
    recordGame: () => {},
  };
}
