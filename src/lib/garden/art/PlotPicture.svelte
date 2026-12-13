<script lang="ts">
  import { stage, type Plant as PlantState } from '../garden.js';
  import { getSeed } from '../seeds.js';
  import Plant from './Plant.svelte';

  /**
   * A plot's picture: dug soil when empty, else the plant at its stage with
   * the fruit waiting on it. Decorative: the plot's button names it.
   */
  let { plant = null, still = false }: { plant?: PlantState | null; still?: boolean } = $props();

  const seed = $derived(plant ? getSeed(plant.seed) : undefined);
</script>

<svg
  viewBox="-42 -96 84 104"
  aria-hidden="true"
  focusable="false"
  data-stage={plant ? stage(plant) : 'empty'}
>
  {#if plant && seed}
    <Plant {seed} stage={stage(plant)} fruit={plant.fruit} {still} />
  {:else}
    <ellipse cx="0" cy="0" rx="28" ry="7" fill="#7c4a24" />
    <path d="M-16 -1h8M-3 1h8M10 -1h7" stroke="#5b3417" stroke-width="2" stroke-linecap="round" />
  {/if}
</svg>

<style>
  svg {
    display: block;
    width: 100%;
    height: 100%;
    overflow: visible;
  }
</style>
