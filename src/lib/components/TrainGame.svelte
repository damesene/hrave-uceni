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
  import { after } from '#lib/utils.js';
  import { gameKeys } from '#lib/keys.js';
  import { onDestroy, onMount } from 'svelte';
  import { timer } from '#lib/state/timer.svelte.js';
  import { playEffect } from '#lib/audio/effects.js';
  import { destroySignal, sequence } from '#lib/lifecycle.js';
  import TrainScene from './TrainScene.svelte';
  import TrainBubble from './TrainBubble.svelte';
  import TrainSlider from './TrainSlider.svelte';
  import { scoreSummary } from '#lib/data/scoring.js';
  import GameDone from './GameDone.svelte';
  import Feedback from './Feedback.svelte';
  import GameProgress from './GameProgress.svelte';
  import { judged, type RoundResult } from '#lib/progress.js';
  import { mathItem } from '#lib/progress/items.js';
  import { gameRecorder } from '#lib/state/recorder.js';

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
  /** Each round's first answer, for the progress pills. */
  let results = $state.raw<RoundResult[]>([]);
  /** Right first tries: read from the pills, so the score and the pills cannot differ. */
  const score = $derived(results.filter((r) => r === 'right').length);
  let phase = $state<'playing' | 'correct' | 'wrong' | 'done'>('playing');
  let cur = $state<Round>(first);
  /** The slider: how many wagons the child says are left. */
  let slideVal = $state(first.total);
  /**
   * The slider was moved this round: until then the answer button is off, so a
   * quick tap on the full train is not counted as a wrong answer.
   */
  let moved = $state(false);
  let vpWidth = $state(0);

  const destroyed = destroySignal();
  /** Facts and the result, for a logged-in child (no-op otherwise). */
  const record = gameRecorder('math:train');
  /** The answer's sound; the next round or the done fanfare stops it. */
  const effects = sequence(destroyed);

  function submit(n: number) {
    if (phase !== 'playing' || !moved) return;
    record.recordAnswer(mathItem(cur.total, '-', cur.taken), n === cur.answer, round, n);
    if (n === cur.answer) {
      results = judged(results, round, 'right');
      phase = 'correct';
      void playEffect('correct', effects.start());
    } else {
      results = judged(results, round, 'wrong');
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
      timer.stop();
      record.recordGame({ correct: score, total: count, mode: 'score' });
      return;
    }
    cur = genRound();
    slideVal = cur.total;
    moved = false;
    phase = 'playing';
  }

  function restart() {
    round = 0;
    results = [];
    stories.reset();
    cur = genRound();
    slideVal = cur.total;
    moved = false;
    phase = 'playing';
    timer.start();
  }

  onMount(() => timer.start());
  onDestroy(() => timer.hide());

  let gameEl = $state<HTMLElement>();

  function handleKey(e: KeyboardEvent) {
    gameKeys(e, gameEl, {
      confirm:
        phase === 'playing' ? () => submit(slideVal) : phase === 'correct' ? nextRound : undefined,
      enterFrom: 'game',
      other: (e) => {
        if (phase !== 'playing') return false;
        if (e.key === 'ArrowLeft') slideVal = Math.max(0, slideVal - 1);
        else if (e.key === 'ArrowRight') slideVal = Math.min(cur.total, slideVal + 1);
        else return false;
        moved = true;
        return true;
      },
    });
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
    <GameProgress {results} {count} current={round} />

    <!-- A new scene each round, so the wagons drive in again -->
    {#key cur.incident.name + '-' + round}
      <TrainScene
        incident={cur.incident}
        total={cur.total}
        taken={cur.taken}
        solved={phase === 'correct'}
        kept={slideVal}
        size={wagonSize(maxNum, wagonsPerRow(vpWidth, maxNum))}
        perRow={wagonsPerRow(vpWidth, maxNum)}
      />
    {/key}

    <TrainBubble
      thief={cur.incident.thief}
      line={incidentLine(cur.template, cur.taken)}
      total={cur.total}
    />

    <div class="answer-area">
      <TrainSlider
        max={cur.total}
        bind:value={slideVal}
        disabled={phase !== 'playing'}
        onmove={() => (moved = true)}
      />
      <button
        class="btn btn-primary btn-lg btn-block btn-submit"
        data-testid="train-submit"
        class:tried-wrong={phase === 'wrong'}
        class:tried-correct={phase === 'correct'}
        disabled={phase === 'wrong' || (phase === 'playing' && !moved)}
        onclick={() => (phase === 'correct' ? nextRound() : submit(slideVal))}
      >
        {#if phase === 'wrong'}
          Hmm, zkus to znovu!
        {:else if phase === 'correct'}
          ▶ Pokračovat
        {:else if !moved}
          👆 Posuň a odpověz
        {:else}
          ✓ Zbývá {slideVal} {wagonWord(slideVal)}
        {/if}
      </button>

      {#if phase === 'correct'}
        <div class="cheer">
          <Feedback kind="right">
            ✨ Bravo, vlaku {leftVerb(cur.answer)}
            {cur.answer}
            {wagonWord(cur.answer)}.
          </Feedback>
        </div>
      {/if}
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

  .cheer {
    margin-top: 6px;
  }

  .btn-submit {
    margin-top: 18px;
  }

  /* The wrong answer: a red button that shakes (disabled while it shows). */
  .btn-submit.tried-wrong {
    --btn-bg: var(--danger-frame);
    --btn-fg: var(--card-solid);
    --btn-edge: transparent;
    animation: shake 0.4s ease;
  }
  .btn-submit.tried-correct {
    animation: popCorrect 0.4s ease;
    opacity: 1;
  }
</style>
