<svelte:options namespace="svg" />

<script lang="ts">
  /** One firefly (piece units, radius 7): a glow and its light. */
  let { color }: { color: string } = $props();
</script>

<circle r="7" fill="#fde047" opacity="0.35" />
<circle r="2.8" fill={color} />
