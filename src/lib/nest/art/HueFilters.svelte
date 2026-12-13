<svelte:options namespace="svg" />

<script lang="ts">
  import { HUES } from '../colors.js';

  /**
   * The recolouring filters (colors.ts) under a drawing's own prefix: a hue
   * turn per colour, `feColorMatrix` so shading and dark lines stay. A drawing
   * puts `filter={hueFilter(uid, hue)}` on the thing's group.
   */
  let { uid }: { uid: string } = $props();
</script>

<defs>
  {#each HUES as degrees, i (i)}
    {#if i > 0}
      <filter id="{uid}-hue-{i}" color-interpolation-filters="sRGB">
        <feColorMatrix type="hueRotate" values={String(degrees)} />
      </filter>
    {/if}
  {/each}
</defs>
