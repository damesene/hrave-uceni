<script lang="ts">
  /**
   * The round progress of the scored games: a thin bar and "N / count" beside it.
   * Each game keeps its own colours.
   */
  interface Props {
    /** Rounds finished so far; the label shows the one being played. */
    round: number;
    /** Rounds in the game. */
    count: number;
    /** Start and end colour of the bar's gradient. */
    colors: readonly [string, string];
  }

  let { round, count, colors }: Props = $props();

  const current = $derived(Math.min(round + 1, count));
</script>

<div class="progress">
  <div class="progress-wrap">
    <div
      class="progress-bar"
      style:width="{(round / count) * 100}%"
      style:--from={colors[0]}
      style:--to={colors[1]}
    ></div>
  </div>
  <span class="progress-label" data-testid="game-round">{current} / {count}</span>
</div>

<style>
  .progress {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .progress-wrap {
    flex: 1;
    height: 10px;
    background: var(--border);
    border-radius: 10px;
    overflow: hidden;
  }

  .progress-bar {
    height: 100%;
    background: linear-gradient(90deg, var(--from), var(--to));
    border-radius: 10px;
    transition: width 0.4s ease;
  }

  .progress-label {
    flex-shrink: 0;
    font-size: 0.85rem;
    font-weight: 700;
    color: var(--text-light);
    font-variant-numeric: tabular-nums;
  }
</style>
