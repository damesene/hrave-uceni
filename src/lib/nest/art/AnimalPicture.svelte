<script lang="ts">
  import type { VisitorId } from '#lib/nest/feeder.js';
  import { VISITOR_ART } from '../art.js';

  /** A visitor on its own (cards, the album): decorative, the card names it. */
  let { id, still = false }: { id: VisitorId; still?: boolean } = $props();
  const Art = $derived(VISITOR_ART[id]);
</script>

<svg viewBox="-40 -76 80 80" aria-hidden="true" focusable="false" data-visitor={id}>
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
