<script lang="ts">
  import { after, gameKey } from '#lib/utils.js';
  import {
    answerDigits,
    arithmeticProblem,
    type ArithmeticKind,
  } from '#lib/games/math/arithmetic.js';
  import { playEffect } from '#lib/audio/effects.js';
  import { destroySignal, sequence } from '#lib/lifecycle.js';
  import MathLearnDots from './MathLearnDots.svelte';
  import MathLearnEquation from './MathLearnEquation.svelte';
  import GameDone from './GameDone.svelte';
  import GameProgress from './GameProgress.svelte';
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
  let score = $state(0);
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
    if (correct) score++;
    phase = correct ? 'correct' : 'wrong';
    void playEffect(correct ? 'correct' : 'wrong', destroyed);
    after(
      correct ? 1100 : 2200,
      () => {
        round++;
        if (round >= count) phase = 'done';
        else nextProblem();
      },
      feedback.start(),
    );
  }

  function restart() {
    feedback.stop();
    round = 0;
    score = 0;
    nextProblem();
  }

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

<div
  class="game"
  bind:this={gameEl}
  class:flash-correct={phase === 'correct'}
  class:flash-wrong={phase === 'wrong'}
>
  {#if phase !== 'done'}
    <GameProgress {round} {count} colors={['#5ba88a', '#34d399']} />

    <MathLearnEquation {kind} {problem} {input} status={phase} />

    <MathLearnDots {kind} a={problem.a} b={problem.b} />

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
      {score}
      {count}
      label="správných odpovědí"
      exitLabel="📋 Výběr"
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
    padding-bottom: 24px;
    transition: background 0.2s;
    border-radius: 16px;
  }

  .flash-correct {
    background: rgba(52, 211, 153, 0.12);
  }
  .flash-wrong {
    background: rgba(255, 107, 107, 0.1);
  }

  /* Feedback banner */
  .feedback-banner {
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.4rem;
    font-weight: 700;
    padding: 10px 28px;
    border-radius: 50px;
  }

  .feedback-banner.ok {
    color: #059669;
    background: var(--correct-bg);
  }
  .feedback-banner.nok {
    color: #dc2626;
    background: var(--wrong-bg);
  }
</style>
