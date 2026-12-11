<script lang="ts">
  interface Props {
    /** The scale runs 0..max. */
    max: number;
    value: number;
    disabled: boolean;
  }
  let { max, value = $bindable(), disabled }: Props = $props();
</script>

<div class="scale">
  <!-- Numbers above the slider, each centred over its thumb position -->
  <div class="axis">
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
    font-family: 'Baloo 2', sans-serif;
    font-size: 0.7rem;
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
    font-size: 0.85rem;
    color: var(--text);
  }
  .tick.active {
    background: var(--blue);
    color: white;
    font-size: 0.95rem;
    box-shadow: 0 2px 6px rgba(96, 165, 250, 0.4);
  }

  .train-slider {
    -webkit-appearance: none;
    appearance: none;
    width: 100%;
    height: 14px;
    background: linear-gradient(90deg, #fee2e2 0%, #dbeafe 50%, #dcfce7 100%);
    border: 2px solid var(--border);
    border-radius: 10px;
    outline: none;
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
    border: 3px solid var(--blue);
    border-radius: 50%;
    cursor: grab;
    box-shadow: 0 4px 14px rgba(96, 165, 250, 0.5);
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
    border: 3px solid var(--blue);
    border-radius: 50%;
    cursor: grab;
    box-shadow: 0 4px 14px rgba(96, 165, 250, 0.5);
  }

  @media (max-width: 500px) {
    .tick {
      font-size: 0.65rem;
    }
    .tick.major {
      font-size: 0.75rem;
    }
    .tick.active {
      font-size: 0.85rem;
    }
  }
</style>
