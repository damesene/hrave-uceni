<script lang="ts">
  import { scoreSummary } from '#lib/data/scoring.js';
  import { betterText } from '#lib/games/practice.js';
  import type { GameResult } from '#lib/results.js';
  import GameDone from './GameDone.svelte';

  /**
   * The end of a practice round (accounts plan, A13, A15): the done screen
   * and what got better ("Lepší ve 4 věcech 🌟" and the items), never what
   * went wrong. The route page navigates.
   */
  interface Props {
    result: GameResult;
    /** The items whose level went up, as the child knows them ("🐱 kočka → cat", "7 + 8"). */
    better: readonly string[];
    /** Another round; left out when nothing more waits. */
    onagain?: () => void;
    /** Back to "Můj pokrok". */
    onexit: () => void;
  }

  let { result, better, onagain, onexit }: Props = $props();
</script>

<GameDone
  summary={scoreSummary(result.correct, result.total, 'správně napoprvé')}
  restartLabel="🎯 Procvičit další"
  onrestart={onagain}
  exitLabel="📊 Můj pokrok"
  {onexit}
>
  <div class="better" data-testid="practice-better" data-count={better.length}>
    {#if better.length > 0}
      <p class="better-title">{betterText(better.length)}&nbsp;🌟</p>
      <ul class="items">
        {#each better as label (label)}
          <li class="item" data-testid="practice-better-item">{label}</li>
        {/each}
      </ul>
    {:else}
      <p class="better-title">Tohle ještě trénujeme&nbsp;💪</p>
    {/if}
  </div>
</GameDone>

<style>
  .better {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    margin-top: 4px;
  }

  .better-title {
    font-family: var(--font-display);
    font-size: var(--fs-lg);
    font-weight: 700;
    line-height: 1.2;
    color: var(--subject-ink);
  }

  .items {
    list-style: none;
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 6px;
    padding: 0;
    margin: 0;
  }

  .item {
    padding: 4px 12px;
    border-radius: var(--radius-pill);
    background: var(--subject-tint);
    color: var(--text);
    font-size: var(--fs-sm);
    font-weight: 700;
  }
</style>
