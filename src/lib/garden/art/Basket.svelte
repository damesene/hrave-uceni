<svelte:options namespace="svg" />

<script lang="ts">
  import Produce from './Produce.svelte';

  /** A woven basket standing on (0, 0), about 90 × 70, with up to four of its produce peeking out. */
  let { produce = [] }: { produce?: string[] } = $props();
  const SPOTS = [
    [-22, -46],
    [-6, -52],
    [10, -48],
    [24, -44],
  ];
</script>

{#each produce.slice(0, 4) as id, i (i)}
  <g transform="translate({SPOTS[i]![0]} {SPOTS[i]![1]})"><Produce {id} /></g>
{/each}
<path d="M-38 -40Q0 -100 38 -40" stroke="#92400e" stroke-width="6" fill="none" />
<path d="M-44 -42H44L36 0H-36Z" fill="#b45309" />
<path d="M-42 -30H42M-39 -18H39M-37 -6H37" stroke="#92400e" stroke-width="3" />
<path d="M-26 -42L-22 0M-8 -42V0M8 -42V0M26 -42L22 0" stroke="#d97706" stroke-width="3" />
<rect x="-46" y="-46" width="92" height="8" rx="4" fill="#d97706" />
