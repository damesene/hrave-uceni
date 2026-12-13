<script lang="ts">
  import { plantKind, stage, type Plant as PlantState } from '../garden.js';
  import { getSeed } from '../seeds.js';
  import Plant from './Plant.svelte';

  /**
   * A bed place's picture: dug soil when empty, else the plant at its stage
   * with its produce, sized to its place (a flower one cell, a bush a column
   * of two, a tree 2 × 2). Decorative: the place's button names it.
   */
  let { plant = null, still = false }: { plant?: PlantState | null; still?: boolean } = $props();

  const kind = $derived(plant ? plantKind(plant) : 'flower');
  const VIEW = {
    flower: '-42 -96 84 104',
    bush: '-42 -184 84 192',
    tree: '-84 -184 168 192',
  } as const;
</script>

<svg
  viewBox={VIEW[kind]}
  preserveAspectRatio="xMidYMax meet"
  aria-hidden="true"
  focusable="false"
  data-stage={plant ? stage(plant) : 'empty'}
>
  {#if plant}
    <Plant seed={getSeed(plant.seed)!} stage={stage(plant)} produce={plant.produce} {still} />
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
