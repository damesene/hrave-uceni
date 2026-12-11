<script lang="ts">
  import type { TrainIncident } from '#lib/content/types.js';
  import {
    incidentLine,
    leftVerb,
    trainNumbers,
    type TrainNumbers,
    wagonSize,
    wagonsPerRow,
    wagonWord,
  } from '#lib/games/math/train.js';
  import { storyPicker } from '#lib/games/math/stories.js';
  import { after, gameKey } from '#lib/utils.js';
  import { playEffect } from '#lib/audio/effects.js';
  import { destroySignal, sequence } from '#lib/lifecycle.js';
  import { motion } from '#lib/motion.js';
  import { fade } from 'svelte/transition';
  import TrainScene from './TrainScene.svelte';
  import TrainBubble from './TrainBubble.svelte';
  import TrainSlider from './TrainSlider.svelte';
  import GameDone from './GameDone.svelte';
  import GameProgress from './GameProgress.svelte';

  /** The train's colours: progress bar and restart button. */
  const TRAIN_BLUE = ['#60a5fa', '#2563eb'] as const;

  interface Props {
    /** Leave the game; the route page navigates to the section menu. */
    onexit: () => void;
    minNum: number;
    maxNum: number;
    count: number;
    /** Validated by the play page's load. */
    incidents: TrainIncident[];
  }
  let { minNum, maxNum, count, incidents, onexit }: Props = $props();
  // Incidents come from the page load and do not change while the game is mounted.
  // svelte-ignore state_referenced_locally
  const stories = storyPicker(incidents);

  interface Round extends TrainNumbers {
    incident: TrainIncident;
    template: string;
  }

  function genRound(): Round {
    const numbers = trainNumbers(minNum, maxNum);
    const { speaker: incident, template } = stories.next();
    return { ...numbers, incident, template };
  }

  // The first round is ready on the first frame (synchronous init).
  const first = genRound();

  let round = $state(0);
  let score = $state(0);
  let phase = $state<'playing' | 'correct' | 'wrong' | 'done'>('playing');
  let cur = $state<Round>(first);
  let attempts = $state(0);
  /** The slider: how many wagons the child says are left. */
  let slideVal = $state(first.total);
  let vpWidth = $state(0);

  const destroyed = destroySignal();
  /** The answer's sound; the next round or the done fanfare stops it. */
  const effects = sequence(destroyed);

  function submit(n: number) {
    if (phase !== 'playing') return;
    if (n === cur.answer) {
      if (attempts === 0) score++;
      phase = 'correct';
      void playEffect('correct', effects.start());
    } else {
      attempts++;
      phase = 'wrong';
      void playEffect('wrong', effects.start());
      after(1100, () => (phase = 'playing'), destroyed);
    }
  }

  function nextRound() {
    if (phase !== 'correct') return;
    effects.stop();
    round++;
    if (round >= count) {
      phase = 'done';
      return;
    }
    cur = genRound();
    slideVal = cur.total;
    attempts = 0;
    phase = 'playing';
  }

  function restart() {
    round = 0;
    score = 0;
    attempts = 0;
    stories.reset();
    cur = genRound();
    slideVal = cur.total;
    phase = 'playing';
  }

  let gameEl = $state<HTMLElement>();

  function handleKey(e: KeyboardEvent) {
    if (!gameKey(e, gameEl)) return;
    if (e.key === 'Enter') {
      if (phase === 'playing') submit(slideVal);
      else if (phase === 'correct') nextRound();
      else return;
      e.preventDefault();
      return;
    }
    if (phase !== 'playing') return;
    if (e.key === 'ArrowLeft') {
      slideVal = Math.max(0, slideVal - 1);
      e.preventDefault();
    } else if (e.key === 'ArrowRight') {
      slideVal = Math.min(cur.total, slideVal + 1);
      e.preventDefault();
    }
  }
</script>

<svelte:window onkeydown={handleKey} bind:innerWidth={vpWidth} />

<div
  class="game"
  bind:this={gameEl}
  data-testid="train"
  data-answer={cur.answer}
  data-phase={phase}
>
  {#if phase !== 'done'}
    <GameProgress {round} {count} colors={TRAIN_BLUE} />

    <!-- A new scene each round, so the wagons drive in again -->
    {#key cur.incident.name + '-' + round}
      <TrainScene
        incident={cur.incident}
        total={cur.total}
        taken={cur.taken}
        solved={phase === 'correct'}
        kept={slideVal}
        size={wagonSize(maxNum)}
        perRow={wagonsPerRow(vpWidth)}
      />
    {/key}

    <TrainBubble
      thief={cur.incident.thief}
      line={incidentLine(cur.template, cur.taken)}
      total={cur.total}
    />

    <div class="answer-area">
      <TrainSlider max={cur.total} bind:value={slideVal} disabled={phase !== 'playing'} />
      <button
        class="btn-submit"
        data-testid="train-submit"
        class:tried-wrong={phase === 'wrong'}
        class:tried-correct={phase === 'correct'}
        disabled={phase === 'wrong'}
        onclick={() => (phase === 'correct' ? nextRound() : submit(slideVal))}
      >
        {#if phase === 'wrong'}
          Hmm, zkus to znovu!
        {:else if phase === 'correct'}
          ▶ Pokračovat
        {:else}
          ✓ Potvrdit zbývá {slideVal} {wagonWord(slideVal)}
        {/if}
      </button>

      {#if phase === 'correct'}
        <div class="cheer-msg" in:fade={motion({ duration: 200 })}>
          ✨ Bravo, vlaku {leftVerb(cur.answer)}
          {cur.answer}
          {wagonWord(cur.answer)}.
        </div>
      {/if}
    </div>
  {:else}
    <GameDone
      {score}
      {count}
      label="Vlak úspěšně dorazil do cíle!"
      exitLabel="📋 Nastavení"
      restartColors={TRAIN_BLUE}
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
    padding-bottom: 28px;
  }

  .answer-area {
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 6px 16px 0;
  }

  .cheer-msg {
    margin-top: 6px;
    text-align: center;
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.05rem;
    font-weight: 700;
    color: #059669;
    background: var(--correct-bg);
    border-radius: 14px;
    padding: 10px 16px;
  }

  .btn-submit {
    margin-top: 18px;
    padding: 14px 24px;
    border: none;
    border-radius: 50px;
    background: linear-gradient(135deg, #34d399, #059669);
    color: white;
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.1rem;
    font-weight: 700;
    cursor: pointer;
    transition: all 0.18s;
    box-shadow: 0 4px 16px rgba(5, 150, 105, 0.35);
  }
  .btn-submit:hover:not(:disabled) {
    transform: translateY(-2px);
    box-shadow: 0 8px 22px rgba(5, 150, 105, 0.45);
  }
  .btn-submit:active:not(:disabled) {
    transform: scale(0.97);
  }
  .btn-submit:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .btn-submit.tried-wrong {
    background: linear-gradient(135deg, #ef4444, #b91c1c);
    box-shadow: 0 4px 16px rgba(220, 38, 38, 0.4);
    animation: shake 0.4s ease;
    opacity: 1;
  }
  .btn-submit.tried-correct {
    animation: popCorrect 0.4s ease;
    opacity: 1;
  }

  @media (max-width: 500px) {
    .btn-submit {
      font-size: 1rem;
      padding: 12px 20px;
    }
  }
</style>
