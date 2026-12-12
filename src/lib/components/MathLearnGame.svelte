<script lang="ts">
  import { after, gameKey } from '#lib/utils.js';
  import { onDestroy, onMount } from 'svelte';
  import { timer } from '#lib/state/timer.svelte.js';
  import {
    answerDigits,
    arithmeticProblem,
    type ArithmeticKind,
  } from '#lib/games/math/arithmetic.js';
  import { playEffect } from '#lib/audio/effects.js';
  import { destroySignal, sequence } from '#lib/lifecycle.js';
  import MathLearnDots from './MathLearnDots.svelte';
  import MathLearnEquation from './MathLearnEquation.svelte';
  import { scoreSummary } from '#lib/data/scoring.js';
  import GameDone from './GameDone.svelte';
  import GameProgress from './GameProgress.svelte';
  import { judged, type RoundResult } from '#lib/progress.js';
  import NumPad from './NumPad.svelte';

  interface Props {
    /** Leave the game; the route page navigates to the section menu. */
    onexit: () => void;
    kind: ArithmeticKind;
    maxNum: number;
    count: number;
  }

  let { kind, maxNum, count, onexit }: Props = $props();

  /** A problem is `playing` until answered, then shows its verdict for a moment. */
  type Phase = 'playing' | 'correct' | 'wrong' | 'done';

  const newProblem = () => arithmeticProblem(kind, maxNum);

  let round = $state(0);
  /** Each round's first answer, for the progress pills. */
  let results = $state.raw<RoundResult[]>([]);
  /** Right first tries: read from the pills, so the score and the pills cannot differ. */
  const score = $derived(results.filter((r) => r === 'right').length);
  // The first problem exists before the first render (no empty 0 + 0 frame).
  let problem = $state.raw(newProblem());
  let input = $state('');
  let phase = $state<Phase>('playing');

  /** Addition answers reach maxNum, subtraction answers maxNum − 1. */
  const digits = $derived(answerDigits(maxNum));

  function pressDigit(n: number) {
    if (phase !== 'playing') return;
    if ((input + String(n)).length <= digits) input += String(n);
  }

  function clearInput() {
    if (phase !== 'playing') return;
    input = '';
  }

  const destroyed = destroySignal();
  /** The pause after an answer; leaving or restarting stops it. */
  const feedback = sequence(destroyed);

  function nextProblem() {
    problem = newProblem();
    input = '';
    phase = 'playing';
  }

  function confirm() {
    if (phase !== 'playing' || !input) return;
    const correct = parseInt(input, 10) === problem.answer;
    results = judged(results, round, correct ? 'right' : 'wrong');
    phase = correct ? 'correct' : 'wrong';
    void playEffect(correct ? 'correct' : 'wrong', destroyed);
    after(
      correct ? 1100 : 2200,
      () => {
        round++;
        if (round >= count) {
          phase = 'done';
          timer.stop();
        } else nextProblem();
      },
      feedback.start(),
    );
  }

  function restart() {
    feedback.stop();
    round = 0;
    results = [];
    nextProblem();
    timer.start();
  }

  onMount(() => timer.start());
  onDestroy(() => timer.hide());

  let gameEl = $state<HTMLElement>();

  function handleKey(e: KeyboardEvent) {
    if (!gameKey(e, gameEl)) return;
    if (e.key >= '0' && e.key <= '9') pressDigit(+e.key);
    else if (e.key === 'Backspace') clearInput();
    else if (e.key === 'Enter' && phase === 'playing') confirm();
    else return;
    // The key is the game's: a focused keypad button is not clicked as well.
    e.preventDefault();
  }
</script>

<svelte:window onkeydown={handleKey} />

<div class="game" bind:this={gameEl}>
  {#if phase !== 'done'}
    <div class="task-stack">
      <GameProgress {results} {count} current={round} scored attached />
      <div
        class="task joined"
        class:good={phase === 'correct'}
        class:bad={phase === 'wrong'}
        data-testid="task-card"
      >
        <MathLearnEquation {kind} {problem} {input} status={phase} />
        <MathLearnDots {kind} a={problem.a} b={problem.b} />
      </div>
    </div>

    {#if phase === 'playing'}
      <NumPad
        ondigit={pressDigit}
        onclear={clearInput}
        onconfirm={confirm}
        canConfirm={input !== ''}
      />
    {:else}
      <div class="feedback-banner" class:ok={phase === 'correct'} class:nok={phase === 'wrong'}>
        {phase === 'correct' ? '✓ Správně!' : `✗ Správně bylo ${problem.answer}`}
      </div>
    {/if}
  {:else}
    <GameDone
      summary={scoreSummary(score, count, 'správných odpovědí')}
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
    gap: 14px;
    padding-bottom: 12px;
  }
  /* Wide screens and phones on their side: the keypad beside the task, so the whole
     game is in view. */
  @media (min-width: 760px), (orientation: landscape) and (max-height: 500px) {
    .game:has(> .task-stack) {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 280px;
      /* The keypad's top level with the task card's. */
      align-items: start;
      column-gap: 24px;
    }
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
    background: var(--glass-fill);
    backdrop-filter: var(--glass-blur);
    border: 3px solid var(--glass-border);
    border-top: 0;
    border-radius: 0 0 var(--radius) var(--radius);
    box-shadow: var(--glass-shadow);
    transition: border-color 0.2s;
  }
  .task.good {
    border-color: var(--success-frame);
  }
  .task.bad {
    border-color: var(--danger-frame);
  }

  /* Feedback banner */
  .feedback-banner {
    font-family: var(--font-display);
    font-size: 1.4rem;
    font-weight: 700;
    padding: 10px 28px;
    border-radius: var(--radius-pill);
  }

  .feedback-banner.ok {
    color: var(--success);
    background: var(--correct-bg);
  }
  .feedback-banner.nok {
    color: var(--danger);
    background: var(--wrong-bg);
  }

  /* A phone on its side: a narrower keypad with lower keys beside the task. */
  @media (orientation: landscape) and (max-height: 500px) {
    .game:has(> .task-stack) {
      grid-template-columns: minmax(0, 1fr) 240px;
      column-gap: 16px;
    }
    .game {
      --key-height: 54px;
      --key-gap: 8px;
      padding-bottom: 0;
    }
  }
</style>
