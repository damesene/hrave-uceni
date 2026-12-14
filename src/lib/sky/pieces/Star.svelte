<svelte:options namespace="svg" />

<script lang="ts">
  /** One star (piece units, radius 7), as the nest's stars were drawn. */
  let { color }: { color: string } = $props();
</script>

<path d="M0 -7L2 -2L7 -2L3 1L5 6L0 3L-5 6L-3 1L-7 -2L-2 -2Z" fill={color} />
