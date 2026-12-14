<script lang="ts">
  import Produce from './Produce.svelte';

  /** One produce on its own (the basket, buttons, the album): decorative, the label names it. */
  let { id }: { id: string } = $props();
</script>

<svg viewBox="-16 -22 32 40" aria-hidden="true" focusable="false" data-produce={id}>
  <Produce {id} />
</svg>

<style>
  svg {
    display: block;
    width: 100%;
    height: 100%;
    overflow: visible;
  }
</style>
