<script lang="ts">
  import { PYRAMID_ROWS, type Op, type PyramidCell } from '#lib/games/math/pyramid.js';

  interface Props {
    cells: PyramidCell[];
    /** ops[0] base to row 2, ops[1] row 2 to row 1, ops[2] row 1 to the top. */
    ops: Op[];
    selectedIdx: number | null;
    /** What the selected cell shows while the child types. */
    inputVal: string;
    onselect: (i: number) => void;
  }
  let { cells, ops, selectedIdx, inputVal, onselect }: Props = $props();
</script>

<div class="pyramid">
  {#each PYRAMID_ROWS as row, ri (ri)}
    <div class="pyramid-row">
      {#if ri > 0}<span class="row-sign">{ops[3 - ri] === '+' ? '+' : '−'}</span>{/if}
      {#each row as i (i)}
        {@const cell = cells[i]}
        {#if cell.given}
          <div class="cell given">
            <span class="cell-num">{cell.value}</span>
          </div>
        {:else}
          <button
            class="cell"
            data-testid="pyramid-cell"
            data-answer={cell.value}
            class:correct={cell.status === 'correct'}
            class:wrong={cell.status === 'wrong'}
            class:selected={selectedIdx === i}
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
    margin-bottom: 20px;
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
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.4rem;
    font-weight: 700;
    color: var(--text-light);
    user-select: none;
  }

  .cell {
    width: 64px;
    height: 64px;
    border-radius: 12px;
    background: var(--card);
    border: 3px solid var(--border);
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

  .cell.given {
    border-color: var(--text-light);
    background: rgba(128, 128, 128, 0.07);
    cursor: default;
  }

  .cell:not(.given):not(.correct):hover:not(.selected) {
    border-color: var(--blue);
  }

  .cell.correct {
    background: var(--correct-bg);
    border-color: var(--green);
    cursor: default;
  }

  .cell.wrong {
    background: var(--wrong-bg);
    border-color: var(--primary);
  }

  .cell.selected {
    border-color: var(--blue);
    background: rgba(96, 165, 250, 0.12);
  }

  .cell.selected.wrong {
    background: var(--wrong-bg);
  }

  .cell-num {
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.5rem;
    font-weight: 700;
    color: var(--text);
    pointer-events: none;
  }

  @media (max-width: 400px) {
    .cell {
      width: 56px;
      height: 56px;
    }
    .cell-num {
      font-size: 1.3rem;
    }
  }
</style>
