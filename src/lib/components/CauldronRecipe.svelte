<script lang="ts">
  interface Ing {
    name: string;
    emoji: string;
    amount: number | null;
  }

  interface Props {
    recipeName: string;
    total: number;
    ingredients: Ing[];
    unknownIdx: number;
    measuredAmount: number;
    phase: 'intro' | 'playing' | 'brewing' | 'feedback' | 'done';
    kind: 'perfect' | 'weak' | 'explosion';
    correctAnswer: number;
  }
  let {
    recipeName,
    total,
    ingredients,
    unknownIdx,
    measuredAmount,
    phase,
    kind,
    correctAnswer,
  }: Props = $props();
</script>

<div class="recipe-scroll">
  <div class="recipe-header">
    <span>📜</span>
    <span class="recipe-name">{recipeName}</span>
    <span class="recipe-total">celkem <strong>{total} g</strong></span>
  </div>
  <div class="recipe-divider"></div>
  {#each ingredients as ing, i (i)}
    <div class="ing-row" class:ing-unknown={i === unknownIdx}>
      <span class="ing-emoji">{ing.emoji}</span>
      <span class="ing-name">{ing.name}</span>
      {#if ing.amount !== null}
        <span class="ing-amt">{ing.amount} g</span>
      {:else if phase === 'intro' || phase === 'playing' || phase === 'brewing'}
        <span class="ing-input" class:filled={measuredAmount > 0}>
          {measuredAmount > 0 ? measuredAmount + ' g' : '? g'}
        </span>
      {:else if kind === 'perfect'}
        <span class="ing-result"><span class="correct">{correctAnswer} g</span></span>
      {:else}
        <span class="ing-result"><s class="wrong">{measuredAmount} g</s></span>
      {/if}
    </div>
  {/each}
</div>

<style>
  .recipe-scroll {
    width: 100%;
    background: var(--recipe-bg, #fffbef);
    border: 2px solid var(--recipe-border, #d4a853);
    border-radius: 16px;
    padding: 12px 14px;
    box-shadow: 0 3px 12px rgba(212, 168, 83, 0.12);
  }
  .recipe-header {
    display: flex;
    align-items: center;
    gap: 7px;
    font-family: 'Baloo 2', sans-serif;
    flex-wrap: wrap;
  }
  .recipe-name {
    font-size: 1rem;
    font-weight: 700;
    color: var(--recipe-text, #92400e);
    flex: 1;
  }
  .recipe-total {
    font-size: 1.15rem;
    color: var(--recipe-text, #92400e);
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
    font-family: 'Baloo 2', sans-serif;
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
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.15rem;
    font-weight: 800;
    color: var(--text-light);
    min-width: 56px;
    padding: 3px 11px;
    border: 2px dashed #a78bfa;
    border-radius: 9px;
    text-align: center;
    transition: all 0.15s;
  }
  .ing-input.filled {
    color: #7c3aed;
    border-style: solid;
    background: #f5f3ff;
    border-color: #7c3aed;
  }
  .ing-result {
    display: flex;
    align-items: center;
    gap: 4px;
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.15rem;
    font-weight: 700;
    padding: 3px 11px;
    border: 2px solid transparent;
  }
  .ing-result .wrong {
    color: var(--primary);
    opacity: 0.8;
  }
  .ing-result .correct {
    color: var(--green);
  }
</style>
