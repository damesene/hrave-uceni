<script lang="ts">
  import { scoreMedal } from '#lib/data/scoring.js';
  import MathDoneButtons from './MathDoneButtons.svelte';

  /**
   * The end of a scored math game (Learn, Cauldron, Train): medal, "score / count",
   * what was counted, and the buttons to play again or leave.
   */
  interface Props {
    /** Rounds right; with `count` it also picks the medal (`scoreMedal`). */
    score: number;
    /** Rounds played. */
    count: number;
    /** What the score counts, or a closing line ("správných odpovědí"). */
    label: string;
    /** The leave button's text (passed to MathDoneButtons). */
    exitLabel: string;
    /** The restart button's gradient; MathDoneButtons' blue-violet when left out. */
    restartColors?: readonly [string, string];
    /** Play the game again. */
    onrestart: () => void;
    /** Leave the game (the route page navigates). */
    onexit: () => void;
  }

  let { score, count, label, exitLabel, restartColors, onrestart, onexit }: Props = $props();

  const medal = $derived(scoreMedal(score, count));
</script>

<div class="done" data-testid="done-screen">
  <div class="done-medal">{medal}</div>
  <div class="done-score" data-testid="done-score">{score} / {count}</div>
  <div class="done-label">{label}</div>
  <MathDoneButtons {onrestart} {onexit} {exitLabel} {restartColors} />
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
