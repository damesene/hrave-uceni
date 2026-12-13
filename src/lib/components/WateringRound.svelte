<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import type { Word } from '#lib/content/types.js';
  import type { ClockWording } from '#lib/games/world/clock.js';
  import { GARDEN_VARIANT } from '#lib/garden/practice.js';
  import type { MixedQuestion } from '#lib/games/practice.js';
  import type { RoundResult } from '#lib/progress.js';
  import { randomId, type GameId } from '#lib/progress/batch.js';
  import type { ProgressSubject } from '#lib/progress/summary.js';
  import type { GameResult } from '#lib/results.js';
  import { gameRecorder, questionRecorder, roundEnded } from '#lib/state/recorder.js';
  import { timer } from '#lib/state/timer.svelte.js';
  import ClockGame from './ClockGame.svelte';
  import ProblemsGame from './ProblemsGame.svelte';
  import Quiz from './Quiz.svelte';
  import type { RoundPart } from './round-part.js';

  /**
   * The garden's watering round ("💧 Zalít", "Garden v2"): one round of
   * questions across subjects, each question played in its subject's game
   * (the Quiz, Příklady, the clock) with that question alone. The round is
   * this host's: one progress strip over every question (each game draws it
   * with the round's pills before its own), one timer, one end. Recording:
   * one game per subject (`english:quiz:garden`, ...), all with the same
   * `round` id, finished together at the end and sent in one batch; their
   * acorns come once, on the last of them (`earnBatch`).
   */
  interface Props {
    questions: MixedQuestion[];
    /** The grade's words: the Quiz's answers. */
    words: Word[];
    /** The clock's settings (the grade's Prvouka settings). */
    follows: boolean;
    wording: ClockWording;
    /** The round's result (right first tries of every question). */
    onfinish: (result: GameResult) => void;
    onexit: () => void;
  }

  let { questions, words, follows, wording, onfinish, onexit }: Props = $props();

  const GAMES: Record<ProgressSubject, GameId> = {
    english: 'english:quiz',
    math: 'math:problems',
    world: 'world:clock',
  };
  const round = randomId();
  // The round is chosen once (the page draws it at its start).
  // svelte-ignore state_referenced_locally
  const subjects = [...new Set(questions.map((q) => q.subject))];
  /** One recorder per subject asked, made during init like every game's. */
  const recorders = new Map(
    subjects.map((s) => [s, gameRecorder(GAMES[s], GARDEN_VARIANT, { round })]),
  );

  let index = $state(0);
  let results = $state.raw<RoundResult[]>([]);
  const question = $derived(questions[index]);

  onMount(() => timer.start());
  onDestroy(() => timer.hide());

  function part(i: number, subject: ProgressSubject): RoundPart {
    return {
      record: questionRecorder(recorders.get(subject)!, i),
      results,
      count: questions.length,
    };
  }

  /** A question ended (right at the first try or not): the next one, or the round's end. */
  function answered(result: GameResult) {
    results = [...results, result.correct === result.total ? 'right' : 'wrong'];
    if (index + 1 < questions.length) {
      index++;
      return;
    }
    timer.stop();
    for (const [subject, record] of recorders) {
      const asked = questions.flatMap((q, i) => (q.subject === subject ? [i] : []));
      const correct = asked.filter((i) => results[i] === 'right').length;
      record.recordGame({ correct, total: asked.length, mode: 'score' });
    }
    // Every subject's game is in the queue: one batch.
    roundEnded();
    onfinish({
      correct: results.filter((r) => r === 'right').length,
      total: questions.length,
      mode: 'score',
    });
  }
</script>

<div class="watering" data-testid="watering-round" data-question={index}>
  {#key index}
    <div class="question" data-subject={question.subject} data-testid="watering-question">
      {#if question.subject === 'english'}
        <Quiz {words} rounds={[question.quiz]} part={part(index, 'english')} onfinish={answered} />
      {:else if question.subject === 'math'}
        <ProblemsGame
          rounds={[question.problem]}
          part={part(index, 'math')}
          onfinish={answered}
          {onexit}
        />
      {:else}
        <ClockGame
          rounds={[question.clock]}
          part={part(index, 'world')}
          {follows}
          {wording}
          onfinish={answered}
          {onexit}
        />
      {/if}
    </div>
  {/key}
</div>

<style>
  .watering {
    width: 100%;
  }
</style>
