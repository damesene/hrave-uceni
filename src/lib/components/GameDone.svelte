<script lang="ts">
  import { scoreMedal } from '#lib/data/scoring.js';
  import { playEffect } from '#lib/audio/effects.js';
  import { destroySignal } from '#lib/lifecycle.js';
  import { onMount } from 'svelte';
  import GameDoneButtons from './GameDoneButtons.svelte';

  /**
   * The end of a scored game (Math Learn, Cauldron, Train, Příklady, the clock): medal, "score / count",
   * what was counted, and the buttons to play again or leave.
   */
  interface Props {
    /** Rounds right; with `count` it also picks the medal (`scoreMedal`). */
    score: number;
    /** Rounds played. */
    count: number;
    /** What the score counts, or a closing line ("správných odpovědí"). */
    label: string;
    /** The leave button's text (passed to GameDoneButtons). */
    exitLabel: string;
    /** The restart button's gradient; GameDoneButtons' blue-violet when left out. */
    restartColors?: readonly [string, string];
    /** Play the game again. */
    onrestart: () => void;
    /** Leave the game (the route page navigates). */
    onexit: () => void;
  }

  let { score, count, label, exitLabel, restartColors, onrestart, onexit }: Props = $props();

  const medal = $derived(scoreMedal(score, count));

  /** The fanfare when the done screen appears; restarting or leaving stops it. */
  const destroyed = destroySignal();
  onMount(() => void playEffect('finish', destroyed));
</script>

<div class="done" data-testid="done-screen">
  <div class="done-medal">{medal}</div>
  <div class="done-score" data-testid="done-score">{score} / {count}</div>
  <div class="done-label">{label}</div>
  <GameDoneButtons {onrestart} {onexit} {exitLabel} {restartColors} />
</div>

<style>
  .done {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    padding: 32px 16px;
    text-align: center;
  }

  .done-medal {
    font-size: 5rem;
  }

  .done-score {
    font-family: 'Baloo 2', sans-serif;
    font-size: 3rem;
    font-weight: 800;
    color: var(--text);
  }

  .done-label {
    font-size: 1rem;
    color: var(--text-light);
    font-weight: 600;
  }
</style>
