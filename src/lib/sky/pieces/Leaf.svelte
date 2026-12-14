<svelte:options namespace="svg" />

<script lang="ts">
  /** One autumn leaf (piece units, radius 7) with its midrib. */
  let { color }: { color: string } = $props();
</script>

<path d="M0 -7Q7 0 0 7Q-7 0 0 -7Z" fill={color} />
<path d="M0 -5V5" stroke="#9a3412" stroke-opacity="0.35" stroke-width="0.8" />
