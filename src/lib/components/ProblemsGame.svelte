<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { after } from '#lib/utils.js';
  import { gameKeys } from '#lib/keys.js';
  import { playEffect } from '#lib/audio/effects.js';
  import { destroySignal, sequence } from '#lib/lifecycle.js';
  import { timer } from '#lib/state/timer.svelte.js';
  import { answerDigits } from '#lib/games/math/arithmetic.js';
  import {
    answerMax,
    problemRounds,
    typeAnswer,
    type Problem,
    type ProblemRange,
  } from '#lib/games/math/problems.js';
  import { scoreSummary } from '#lib/data/scoring.js';
  import GameDone from './GameDone.svelte';
  import Feedback from './Feedback.svelte';
  import GameProgress from './GameProgress.svelte';
  import { judged, type RoundResult } from '#lib/progress.js';
  import { mathItem } from '#lib/progress/items.js';
  import { PRACTICE_VARIANT } from '#lib/progress/practice.js';
  import type { GameResult } from '#lib/results.js';
  import { gameRecorder } from '#lib/state/recorder.js';
  import NumPad from './NumPad.svelte';
  import ProblemLine from './ProblemLine.svelte';
  import { partStrip, type RoundPart } from './round-part.js';

  type Props = {
    /** Leave the game; the route page navigates to the game's menu. */
    onexit: () => void;
  } & (
    | {
        /** Operands, the largest result and the operations (normalized settings). */
        range: ProblemRange;
        count: number;
        rounds?: undefined;
        onfinish?: undefined;
        recordAs?: undefined;
        part?: undefined;
      }
    | {
        /**
         * A practice round (accounts plan, A13): these problems in this order,
         * recorded as practice; the end goes to `onfinish` (the page shows it).
         */
        rounds: Problem[];
        onfinish: (result: GameResult) => void;
        /** The variant the rounds are recorded with (default practice; the garden's `garden`). */
        recordAs?: string;
        /** A question of a mixed round: its host records, times and counts (`RoundPart`). */
        part?: RoundPart;
        range?: undefined;
        count?: undefined;
      }
  );

  let { range, count: setCount, rounds: fixed, onexit, onfinish, recordAs, part }: Props = $props();

  /**
   * A round is `playing` until answered right, then shows "Správně" for a moment.
   * A wrong answer never shows the result: the child's number stays, red, until
   * the child changes it, and the round goes on (P4, P13).
   */
  type Phase = 'playing' | 'correct' | 'done';

  const newRounds = () => fixed ?? problemRounds(range!, setCount!, Math.random);

  // The game starts once from its props (a new game is a new page).
  let rounds = $state.raw(newRounds());
  const count = $derived(rounds.length);
  const digits = $derived(
    answerDigits(range ? answerMax(range) : Math.max(...rounds.map((p) => p.answer))),
  );
  let round = $state(0);
  /** Each round's first answer, for the progress pills. */
  let results = $state.raw<RoundResult[]>([]);
  /** Right first tries: read from the pills, so the score and the pills cannot differ. */
  const score = $derived(results.filter((r) => r === 'right').length);
  let phase = $state<Phase>('playing');

  let input = $state('');
  /** The number in the box was confirmed wrong: it stays red until the child changes it. */
  let wrong = $state(false);
  /** "Zkus to znovu" shows until the child changes the answer. */
  let tryAgain = $state(false);
  /** The next digit replaces the red number. */
  let fresh = $state(false);
  /** The short red flash of a wrong answer. */
  let wrongFlash = $state(false);

  const problem = $derived(rounds[Math.min(round, rounds.length - 1)]);
  /** A changed answer is needed after a wrong one (P13). */
  const canConfirm = $derived(input !== '' && !wrong);
  const boxStatus = $derived(
    phase === 'correct' ? 'correct' : wrong ? 'wrong' : input ? 'typed' : 'empty',
  );

  const destroyed = destroySignal();
  /** Facts and the result, for a logged-in child (no-op otherwise). */
  // svelte-ignore state_referenced_locally
  const record =
    part?.record ??
    gameRecorder('math:problems', fixed ? (recordAs ?? PRACTICE_VARIANT) : undefined);
  /** The pause after a right answer, and the flash of a wrong one; leaving or restarting stops it. */
  const feedback = sequence(destroyed);

  // A question of a mixed round: the host keeps the round's timer.
  onMount(() => {
    if (!part) timer.start();
  });
  onDestroy(() => {
    if (!part) timer.hide();
  });

  /** A key press: every press ends `fresh`; one that changes nothing keeps the mark. */
  function setInput(next: string) {
    fresh = false;
    if (next === input) return;
    input = next;
    wrong = false;
    tryAgain = false;
  }

  function pressDigit(d: number) {
    if (phase !== 'playing') return;
    setInput(fresh ? String(d) : typeAnswer(input, d, digits));
  }

  function pressBack() {
    if (phase !== 'playing') return;
    setInput(input.slice(0, -1));
  }

  function confirm() {
    if (phase !== 'playing' || !canConfirm) return;
    const fact = mathItem(problem.a, problem.op === 'add' ? '+' : '-', problem.b);
    record.recordAnswer(fact, Number(input) === problem.answer, round, input);
    if (Number(input) === problem.answer) {
      void playEffect('correct', destroyed);
      results = judged(results, round, 'right');
      wrongFlash = false;
      phase = 'correct';
      after(1100, nextRound, feedback.start());
      return;
    }
    // Never the result: the child's number stays, red, and the round goes on.
    void playEffect('wrong', destroyed);
    results = judged(results, round, 'wrong');
    wrong = true;
    tryAgain = true;
    fresh = true;
    wrongFlash = true;
    after(700, () => (wrongFlash = false), feedback.start());
  }

  function startRound() {
    input = '';
    wrong = false;
    tryAgain = false;
    fresh = false;
    wrongFlash = false;
    phase = 'playing';
  }

  function nextRound() {
    round++;
    if (round >= count) {
      const result: GameResult = { correct: score, total: count, mode: 'score' };
      if (!part) timer.stop();
      record.recordGame(result);
      if (onfinish) onfinish(result);
      else phase = 'done';
    } else startRound();
  }

  function restart() {
    feedback.stop();
    rounds = newRounds();
    round = 0;
    results = [];
    startRound();
    timer.start();
  }

  let gameEl = $state<HTMLElement>();

  function handleKey(e: KeyboardEvent) {
    gameKeys(e, gameEl, {
      active: phase === 'playing',
      digit: pressDigit,
      clear: pressBack,
      confirm: canConfirm ? confirm : undefined,
    });
  }
</script>

<svelte:window onkeydown={handleKey} />

<div class="game" bind:this={gameEl} data-testid="problems-game" data-phase={phase}>
  {#if phase !== 'done'}
    <div class="task-stack">
      <GameProgress
        {...partStrip(part, results, count, round)}
        label="Příklad"
        attached
        frame={phase === 'correct' ? 'right' : wrongFlash ? 'wrong' : undefined}
      />
      <!-- The frame turns green when right, red for a moment when wrong; the number stays red. -->
      <div
        class="task glass joined"
        class:good={phase === 'correct'}
        class:bad={wrongFlash}
        data-testid="task-card"
      >
        <ProblemLine {problem} {input} status={boxStatus} />

        <!-- One line for the task or the verdict: it keeps its height, nothing jumps. -->
        <div class="status" role="status" aria-live="polite" data-testid="problems-status">
          {#if phase === 'correct'}
            <Feedback kind="right" text="✓ Správně!" />
          {:else if tryAgain}
            <Feedback kind="wrong" text="✗ Zkus to znovu" />
          {:else}
            <span class="instruction">Napiš výsledek</span>
          {/if}
        </div>
      </div>
    </div>

    <!-- The keypad stays in place (hidden) while "Správně" shows: nothing jumps. -->
    <div class="controls" class:idle={phase !== 'playing'} inert={phase !== 'playing'}>
      <NumPad ondigit={pressDigit} onclear={pressBack} onconfirm={confirm} {canConfirm} />
    </div>
  {:else}
    <GameDone
      summary={scoreSummary(score, count, 'správně napoprvé')}
      exitLabel="📋 Výběr her"
      onrestart={restart}
      {onexit}
    />
  {/if}
</div>

<style>
  .game {
    width: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    padding-bottom: 24px;
  }

  /* The task card: glass, the progress strip its top; right and wrong show on its frame. */
  .task-stack {
    width: 100%;
  }
  .task {
    width: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    padding: 14px 12px 16px;
    --glass-border-width: 3px;
    border-top: 0;
    border-radius: 0 0 var(--radius) var(--radius);
    transition: border-color 0.2s;
  }
  .task.good {
    border-color: var(--success-frame);
  }
  .task.bad {
    border-color: var(--danger-frame);
  }

  .status {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 2.6rem;
    text-align: center;
  }

  .instruction {
    font-family: var(--font-display);
    font-size: 1.6rem;
    font-weight: 700;
    line-height: 1.2;
    color: var(--text);
    margin: 0;
  }

  .controls {
    display: flex;
    justify-content: center;
    width: 100%;
  }

  .controls.idle {
    visibility: hidden;
  }

  @media (max-width: 400px) {
    .instruction {
      font-size: 1.4rem;
    }
  }
</style>
