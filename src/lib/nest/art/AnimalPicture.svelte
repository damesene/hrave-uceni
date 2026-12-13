<script lang="ts">
  import { ANIMAL_ART } from '../animal-art.js';
  import type { AnimalId } from '../animals.js';

  /** An animal on its own (cards, the album, buttons): decorative, the card names it. */
  let { id, still = false }: { id: AnimalId; still?: boolean } = $props();
  const Art = $derived(ANIMAL_ART[id]);
</script>

<svg viewBox="-40 -76 80 80" aria-hidden="true" focusable="false" data-animal={id}>
  <Art {still} />
</svg>

<style>
  svg {
    display: block;
    width: 100%;
    height: 100%;
    overflow: visible;
  }
</style>
