<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { after, gameKey } from '#lib/utils.js';
  import { playEffect } from '#lib/audio/effects.js';
  import { destroySignal, sequence } from '#lib/lifecycle.js';
  import { timer } from '#lib/state/timer.svelte.js';
  import { answerDigits } from '#lib/games/math/arithmetic.js';
  import {
    answerMax,
    problemRounds,
    typeAnswer,
    type ProblemRange,
  } from '#lib/games/math/problems.js';
  import GameDone from './GameDone.svelte';
  import GameProgress from './GameProgress.svelte';
  import NumPad from './NumPad.svelte';
  import ProblemLine from './ProblemLine.svelte';

  interface Props {
    /** Operands, the largest result and the operations (normalized settings). */
    range: ProblemRange;
    count: number;
    /** Leave the game; the route page navigates to the game's menu. */
    onexit: () => void;
  }

  let { range, count, onexit }: Props = $props();

  /**
   * A round is `playing` until answered right, then shows "Správně" for a moment.
   * A wrong answer never shows the result: the child's number stays, red, until
   * the child changes it, and the round goes on (P4, P13).
   */
  type Phase = 'playing' | 'correct' | 'done';

  const newRounds = () => problemRounds(range, count, Math.random);

  // The game starts once from its props (a new game is a new page).
  let rounds = $state.raw(newRounds());
  const digits = $derived(answerDigits(answerMax(range)));
  let round = $state(0);
  let score = $state(0);
  let phase = $state<Phase>('playing');
  /** No wrong answer yet in this round: only first tries score. */
  let firstTry = true;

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
  /** The pause after a right answer, and the flash of a wrong one; leaving or restarting stops it. */
  const feedback = sequence(destroyed);

  onMount(() => timer.start());
  onDestroy(() => timer.hide());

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
    if (Number(input) === problem.answer) {
      void playEffect('correct', destroyed);
      if (firstTry) score++;
      wrongFlash = false;
      phase = 'correct';
      after(1100, nextRound, feedback.start());
      return;
    }
    // Never the result: the child's number stays, red, and the round goes on.
    void playEffect('wrong', destroyed);
    firstTry = false;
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
    firstTry = true;
    phase = 'playing';
  }

  function nextRound() {
    round++;
    if (round >= count) {
      phase = 'done';
      timer.stop();
    } else startRound();
  }

  function restart() {
    feedback.stop();
    rounds = newRounds();
    round = 0;
    score = 0;
    startRound();
    timer.start();
  }

  let gameEl = $state<HTMLElement>();

  function handleKey(e: KeyboardEvent) {
    if (phase !== 'playing' || !gameKey(e, gameEl)) return;
    if (e.key === 'Enter') {
      // A focused keypad button keeps its Enter (it clicks the button): only with
      // nothing in the game focused does Enter answer.
      if (e.target !== document.body || !canConfirm) return;
      confirm();
    } else if (e.key >= '0' && e.key <= '9') pressDigit(+e.key);
    else if (e.key === 'Backspace') pressBack();
    else return;
    // The key is the game's: a focused button is not clicked as well.
    e.preventDefault();
  }
</script>

<svelte:window onkeydown={handleKey} />

<div
  class="game"
  bind:this={gameEl}
  class:flash-correct={phase === 'correct'}
  class:flash-wrong={wrongFlash}
  data-testid="problems-game"
  data-phase={phase}
>
  {#if phase !== 'done'}
    <GameProgress {round} {count} colors={['#f59e0b', '#fbbf24']} />

    <ProblemLine {problem} {input} status={boxStatus} />

    <!-- One line for the task or the verdict: it keeps its height, nothing jumps. -->
    <div class="status" role="status" aria-live="polite" data-testid="problems-status">
      {#if phase === 'correct'}
        <span class="verdict ok">✓ Správně!</span>
      {:else if tryAgain}
        <span class="verdict nok">✗ Zkus to znovu</span>
      {:else}
        <span class="instruction">Napiš výsledek</span>
      {/if}
    </div>

    <!-- The keypad stays in place (hidden) while "Správně" shows: nothing jumps. -->
    <div class="controls" class:idle={phase !== 'playing'} inert={phase !== 'playing'}>
      <NumPad ondigit={pressDigit} onclear={pressBack} onconfirm={confirm} {canConfirm} />
    </div>
  {:else}
    <GameDone
      {score}
      {count}
      label="správně napoprvé"
      exitLabel="📋 Výběr"
      restartColors={['#fbbf24', '#d97706']}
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
    transition: background 0.2s;
    border-radius: 16px;
  }

  .flash-correct {
    background: rgba(52, 211, 153, 0.12);
  }
  .flash-wrong {
    background: rgba(255, 107, 107, 0.1);
  }

  .status {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 2.6rem;
    text-align: center;
  }

  .instruction {
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.6rem;
    font-weight: 700;
    line-height: 1.2;
    color: var(--text);
    margin: 0;
  }

  .verdict {
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.3rem;
    font-weight: 700;
    line-height: 1.2;
    padding: 4px 20px;
    border-radius: 24px;
  }

  .verdict.ok {
    color: #059669;
    background: var(--correct-bg);
  }
  .verdict.nok {
    color: #dc2626;
    background: var(--wrong-bg);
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
