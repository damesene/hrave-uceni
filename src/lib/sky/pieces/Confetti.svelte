<svelte:options namespace="svg" />

<script lang="ts">
  /** One bit of confetti (piece units, radius 3.5). */
  let { color }: { color: string } = $props();
</script>

<rect x="-3" y="-1.5" width="6" height="3" rx="1" fill={color} />
