<script lang="ts">
  import { PYRAMID_ROWS, type Op, type PyramidCell } from '#lib/games/math/pyramid.js';

  interface Props {
    cells: PyramidCell[];
    /** ops[0] base to row 2, ops[1] row 2 to row 1, ops[2] row 1 to the top. */
    ops: Op[];
    /** Show each row's sign (the mixed pyramid, where rows differ); one kind needs none. */
    signs: boolean;
    selectedIdx: number | null;
    /** What the selected cell shows while the child types. */
    inputVal: string;
    onselect: (i: number) => void;
  }
  let { cells, ops, signs, selectedIdx, inputVal, onselect }: Props = $props();
</script>

<div class="pyramid">
  {#each PYRAMID_ROWS as row, ri (ri)}
    <div class="pyramid-row">
      {#if signs && ri > 0}<span class="row-sign" data-testid="pyramid-sign">
          {ops[3 - ri] === '+' ? '+' : '−'}
        </span>{/if}
      {#each row as i (i)}
        {@const cell = cells[i]}
        {#if cell.given}
          <div class="cell given" data-testid="pyramid-given">
            <span class="cell-num">{cell.value}</span>
          </div>
        {:else}
          <button
            class="cell"
            data-testid="pyramid-cell"
            data-answer={cell.value}
            class:correct={cell.status === 'correct'}
            class:wrong={cell.status === 'wrong'}
            class:is-right={cell.status === 'correct'}
            class:is-wrong={cell.status === 'wrong'}
            class:selected={selectedIdx === i}
            class:is-chosen={selectedIdx === i}
            class:is-empty={selectedIdx !== i && cell.status === 'idle' && !cell.input}
            class:is-typed={selectedIdx !== i && cell.status === 'idle' && !!cell.input}
            onclick={() => onselect(i)}
          >
            <span class="cell-num">
              {selectedIdx === i ? inputVal || '?' : cell.input || '?'}
            </span>
          </button>
        {/if}
      {/each}
    </div>
  {/each}
</div>

<style>
  .pyramid {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    margin-bottom: 12px;
  }

  .pyramid-row {
    display: flex;
    gap: 6px;
    position: relative;
    align-items: center;
  }

  .row-sign {
    position: absolute;
    right: calc(100% + 10px);
    font-family: var(--font-display);
    font-size: 1.4rem;
    font-weight: 700;
    color: var(--subject-ink);
    user-select: none;
  }

  /* A cell on a ledge like the keys; empty, typed, chosen, right and wrong are
     the shared looks (global.css). */
  .cell {
    width: 64px;
    height: 64px;
    border-radius: var(--radius-sm);
    background: var(--card-solid);
    border: 3px solid var(--border);
    box-shadow: 0 4px 0 var(--border);
    display: flex;
    align-items: center;
    justify-content: center;
    transition:
      border-color 0.15s,
      background 0.15s;
    font-family: inherit;
    padding: 0;
    cursor: pointer;
  }

  /* A given number: flat, filled in the subject's tint inside its ring (the
     tile's edge: a tint alone vanishes into the light skies), nothing to tap. */
  .cell.given {
    border: none;
    background: var(--subject-tint);
    box-shadow: var(--subject-ring);
    cursor: default;
  }
  .cell.given .cell-num {
    color: var(--subject-ink);
  }

  .cell.correct {
    box-shadow: none;
    cursor: default;
  }

  .cell-num {
    font-family: var(--font-display);
    font-size: 1.5rem;
    font-weight: 700;
    color: var(--text);
    pointer-events: none;
  }

  /* Larger cells where the keypad still fits under the pyramid. */
  @media (min-width: 768px) and (min-height: 900px) {
    .cell {
      width: 72px;
      height: 72px;
    }
    .cell-num {
      font-size: 1.7rem;
    }
  }

  @media (max-width: 400px), (max-height: 820px) {
    .cell {
      width: 54px;
      height: 54px;
    }
    .cell-num {
      font-size: 1.3rem;
    }
  }
</style>
