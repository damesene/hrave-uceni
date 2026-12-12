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
  import { scoreSummary } from '#lib/data/scoring.js';
  import GameDone from './GameDone.svelte';
  import GameProgress from './GameProgress.svelte';
  import { judged, type RoundResult } from '#lib/progress.js';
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
      phase = 'done';
      timer.stop();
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

<div class="game" bind:this={gameEl} data-testid="problems-game" data-phase={phase}>
  {#if phase !== 'done'}
    <div class="task-stack">
      <GameProgress {results} {count} current={round} label="Příklad" scored attached />
      <!-- The frame turns green when right, red for a moment when wrong; the number stays red. -->
      <div
        class="task joined"
        class:good={phase === 'correct'}
        class:bad={wrongFlash}
        data-testid="task-card"
      >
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

  .verdict {
    font-family: var(--font-display);
    font-size: 1.3rem;
    font-weight: 700;
    line-height: 1.2;
    padding: 4px 20px;
    border-radius: 24px;
  }

  .verdict.ok {
    color: var(--success);
    background: var(--correct-bg);
  }
  .verdict.nok {
    color: var(--danger);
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
