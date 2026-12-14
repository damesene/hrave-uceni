<svelte:options namespace="svg" />

<script lang="ts">
  /** One soap bubble (piece units, radius 8) with its shine. */
  let { color }: { color: string } = $props();
</script>

<circle r="7.2" fill={color} fill-opacity="0.35" stroke="#38bdf8" stroke-width="1.5" />
<circle cx="-2.5" cy="-2.5" r="1.8" fill="#fff" />
