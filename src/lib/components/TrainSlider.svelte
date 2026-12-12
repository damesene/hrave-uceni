<script lang="ts">
  interface Props {
    /** The scale runs 0..max. */
    max: number;
    value: number;
    disabled: boolean;
    /** The child moved the slider. */
    onmove?: () => void;
  }
  let { max, value = $bindable(), disabled, onmove }: Props = $props();
</script>

<div class="scale">
  <!-- Numbers above the slider, each centred over its thumb position -->
  <div class="axis" class:dense={max > 12}>
    {#each { length: max + 1 }, i (i)}
      <span
        class="tick"
        class:major={i % 5 === 0 || i === max}
        class:active={i === value}
        style="left: calc({i / max} * (100% - var(--thumb-w)) + var(--thumb-w) / 2);"
      >
        {i}
      </span>
    {/each}
  </div>
  <input
    type="range"
    min="0"
    {max}
    step="1"
    bind:value
    oninput={() => onmove?.()}
    {disabled}
    class="train-slider"
    data-testid="train-slider"
  />
</div>

<style>
  .scale {
    --thumb-w: 32px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .axis {
    position: relative;
    width: 100%;
    height: 22px;
  }

  .tick {
    position: absolute;
    top: 0;
    transform: translateX(-50%);
    font-family: var(--font-display);
    font-size: var(--fs-sm);
    font-weight: 600;
    color: var(--text-light);
    padding: 1px 4px;
    border-radius: 6px;
    transition: all 0.15s;
    user-select: none;
    pointer-events: none;
    white-space: nowrap;
  }
  .tick.major {
    color: var(--text);
  }
  .tick.active {
    z-index: 1;
    background: var(--subject-accent);
    color: var(--on-accent);
    font-size: var(--fs-md);
    box-shadow: 0 2px 6px color-mix(in srgb, var(--subject-accent) 40%, transparent);
  }
  /* A dense scale: the chosen number's bubble sits above the number row, pointing
     at its place, so it never covers its neighbours (the fives stay readable). */
  .axis.dense {
    height: 50px;
  }
  .dense .tick {
    top: 28px;
  }
  .dense .tick.active {
    top: 0;
  }
  .dense .tick.active::after {
    content: '';
    position: absolute;
    left: 50%;
    bottom: -5px;
    translate: -50% 0;
    border: 5px solid transparent;
    border-bottom: 0;
    border-top-color: var(--subject-accent);
  }

  .train-slider {
    -webkit-appearance: none;
    appearance: none;
    width: 100%;
    height: 14px;
    background: var(--sunken);
    border: 2px solid var(--border);
    border-radius: var(--radius-sm);
    cursor: pointer;
    transition: opacity 0.2s;
  }
  .train-slider:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  .train-slider::-webkit-slider-thumb {
    -webkit-appearance: none;
    appearance: none;
    width: var(--thumb-w);
    height: var(--thumb-w);
    background: white;
    border: 3px solid var(--subject-accent);
    border-radius: 50%;
    cursor: grab;
    box-shadow: 0 4px 14px color-mix(in srgb, var(--subject-accent) 45%, transparent);
    transition: transform 0.1s;
  }
  .train-slider::-webkit-slider-thumb:active {
    cursor: grabbing;
    transform: scale(1.12);
  }

  .train-slider::-moz-range-thumb {
    width: var(--thumb-w);
    height: var(--thumb-w);
    background: white;
    border: 3px solid var(--subject-accent);
    border-radius: 50%;
    cursor: grab;
    box-shadow: 0 4px 14px color-mix(in srgb, var(--subject-accent) 45%, transparent);
  }

  @media (max-width: 500px) {
    /* Many wagons on a phone: the fives and the chosen number, readable, not crammed. */
    .dense .tick:not(.major):not(.active) {
      visibility: hidden;
    }
  }
</style>
