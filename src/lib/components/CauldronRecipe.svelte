<script lang="ts">
  import type { BrewKind, CauldronPhase, CauldronRound } from '#lib/games/math/cauldron.js';

  interface Props {
    /** The recipe: its name, total and ingredients, one of them weighed by the child. */
    round: CauldronRound;
    measuredAmount: number;
    phase: CauldronPhase;
    kind: BrewKind;
  }
  let { round, measuredAmount, phase, kind }: Props = $props();
</script>

<div class="recipe-scroll">
  <div class="recipe-header">
    <span>📜</span>
    <span class="recipe-name">{round.recipeName}</span>
    <span class="recipe-total">celkem <strong>{round.total} g</strong></span>
  </div>
  <div class="recipe-divider"></div>
  {#each round.ingredients as ing, i (i)}
    <div class="ing-row" class:ing-unknown={i === round.unknownIdx}>
      <span class="ing-emoji">{ing.emoji}</span>
      <span class="ing-name">{ing.name}</span>
      {#if ing.amount !== null}
        <span class="ing-amt">{ing.amount} g</span>
      {:else if phase === 'intro' || phase === 'playing' || phase === 'brewing'}
        <span class="ing-input" class:filled={measuredAmount > 0}>
          {measuredAmount > 0 ? measuredAmount + ' g' : '? g'}
        </span>
      {:else if kind === 'perfect'}
        <span class="ing-result"><span class="correct">{round.correctAnswer} g</span></span>
      {:else}
        <span class="ing-result"><s class="wrong">{measuredAmount} g</s></span>
      {/if}
    </div>
  {/each}
</div>

<style>
  .recipe-scroll {
    width: 100%;
    background: var(--recipe-bg);
    border: 2px solid var(--recipe-border);
    border-radius: 16px;
    padding: 12px 14px;
    box-shadow: 0 3px 12px rgba(212, 168, 83, 0.12);
  }
  .recipe-header {
    display: flex;
    align-items: center;
    gap: 7px;
    font-family: var(--font-display);
    flex-wrap: wrap;
  }
  .recipe-name {
    font-size: 1rem;
    font-weight: 700;
    color: var(--recipe-text);
    flex: 1;
  }
  /* On its own line always: the recipe's name keeps the whole width. */
  .recipe-total {
    flex-basis: 100%;
    font-size: 1.15rem;
    color: var(--recipe-text);
    white-space: nowrap;
  }
  .recipe-divider {
    height: 1px;
    background: var(--recipe-divider, rgba(212, 168, 83, 0.4));
    margin: 8px 0 6px;
  }
  .ing-row {
    display: flex;
    align-items: center;
    gap: 7px;
    padding: 5px 0;
    border-bottom: 1px solid var(--recipe-row-border, rgba(212, 168, 83, 0.2));
  }
  .ing-row:last-child {
    border-bottom: none;
  }
  .ing-emoji {
    font-size: 1.2rem;
    flex-shrink: 0;
  }
  .ing-name {
    flex: 1;
    font-size: 0.9rem;
    font-weight: 600;
    color: var(--text);
  }
  .ing-amt {
    font-family: var(--font-display);
    font-size: 1.15rem;
    font-weight: 700;
    color: var(--text);
    padding: 3px 11px;
    border: 2px solid transparent;
  }
  .ing-unknown {
    background: rgba(167, 139, 250, 0.07);
    border-radius: 8px;
    padding: 3px 5px;
    margin: -3px -5px;
  }
  .ing-input {
    font-family: var(--font-display);
    font-size: 1.15rem;
    font-weight: 800;
    color: var(--text-light);
    min-width: 56px;
    padding: 3px 11px;
    border: 2px dashed var(--border-strong);
    border-radius: 9px;
    text-align: center;
    transition: all 0.15s;
  }
  .ing-input.filled {
    color: var(--accent-ink);
    border-style: solid;
    background: var(--accent-tint);
    border-color: var(--accent-ink);
  }
  .ing-result {
    display: flex;
    align-items: center;
    gap: 4px;
    font-family: var(--font-display);
    font-size: 1.15rem;
    font-weight: 700;
    padding: 3px 11px;
    border: 2px solid transparent;
  }
  .ing-result .wrong {
    color: var(--danger);
    opacity: 0.8;
  }
  .ing-result .correct {
    color: var(--success);
  }

  @media (max-width: 600px) {
    .recipe-scroll {
      padding: 8px 12px;
    }
    .recipe-divider {
      margin: 6px 0 2px;
    }
    .ing-row {
      padding: 1px 0;
    }
    .recipe-name {
      font-size: 0.95rem;
      line-height: 1.25;
    }
  }
</style>
