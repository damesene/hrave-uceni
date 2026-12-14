<svelte:options namespace="svg" />

<script lang="ts">
  /** One snowflake (piece units, radius 4.5): white with a faint cool rim, so it reads on a light sky. */
  let { color }: { color: string } = $props();
</script>

<circle r="4" fill={color} stroke="#60a5fa" stroke-opacity="0.75" stroke-width="1.4" />
