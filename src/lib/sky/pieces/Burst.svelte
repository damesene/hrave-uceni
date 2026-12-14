<svelte:options namespace="svg" />

<script lang="ts">
  /** One firework burst (piece units, radius 26): ten rays in the festive colours and a bright core. */
  let { colors, index }: { colors: readonly string[]; index: number } = $props();
  const RAYS = Array.from({ length: 10 }, (_, i) => (i * Math.PI * 2) / 10);
  const R = 26;
</script>

{#each RAYS as angle, i (i)}
  <line
    x1={Math.cos(angle) * R * 0.35}
    y1={Math.sin(angle) * R * 0.35}
    x2={Math.cos(angle) * R}
    y2={Math.sin(angle) * R}
    stroke={colors[(index * 3 + i) % colors.length]}
    stroke-width="3"
    stroke-linecap="round"
  />
{/each}
<circle r="3" fill="#fde68a" />
