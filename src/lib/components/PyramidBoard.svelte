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

  /* An empty cell looks tappable: dashed, on a ledge like the keys. */
  .cell {
    width: 64px;
    height: 64px;
    border-radius: var(--radius-sm);
    background: var(--card-solid);
    border: 3px dashed var(--border-strong);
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

  /* A given number: flat, filled in the subject's tint, nothing to tap. */
  .cell.given {
    border: 3px solid transparent;
    background: var(--subject-tint);
    box-shadow: var(--subject-ring);
    cursor: default;
  }
  .cell.given .cell-num {
    color: var(--subject-ink);
  }

  @media (hover: hover) {
    .cell:not(.given):not(.correct):hover:not(.selected) {
      border-color: var(--hover-border);
    }
  }

  .cell.correct {
    border-style: solid;
    box-shadow: none;
    cursor: default;
  }

  .cell.wrong {
    border-style: solid;
  }

  .cell.selected {
    border-style: solid;
    border-color: var(--subject-accent);
    background: var(--subject-tint);
  }

  /*
   * The wrong cell the check selects keeps its red border; the selection is a
   * neutral ring in the text colour, a gap away, so red and orange never blur.
   */
  .cell.selected.wrong {
    outline: 3px solid var(--text);
    outline-offset: 3px;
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
