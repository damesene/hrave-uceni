<svelte:options namespace="svg" />

<script lang="ts">
  /**
   * Nest (slot bubble): the owl's greeting bought in the shop. Its text is a
   * path (src/lib/icons/glyphs.ts, `OWL_BUBBLE_*`), the bubble sized to it.
   */
  interface Props {
    glyph: { d: string; w: number };
  }
  let { glyph }: Props = $props();
  const half = $derived(glyph.w / 2 + 14);
</script>

<path d="M-24 16L-36 34L-8 18Z" fill="#fff" />
<rect x={-half} y="-22" width={half * 2} height="44" rx="18" fill="#fff" />
<path d={glyph.d} fill="#6d28d9" />
