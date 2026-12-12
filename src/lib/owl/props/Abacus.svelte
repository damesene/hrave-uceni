<svelte:options namespace="svg" />

<script lang="ts">
  /** Rows: y, colour, beads pushed left (the rest wait faint on the right). */
  const ROWS: [number, string, number][] = [
    [-13, '#ef4444', 3],
    [-1, '#3b82f6', 2],
    [11, '#22c55e', 4],
  ];
</script>

<!-- Math (slot hand): an abacus held in front. -->
<rect
  x="-40"
  y="-24"
  width="80"
  height="46"
  rx="7"
  fill="#fff7ed"
  stroke="#92400e"
  stroke-width="5"
/>
{#each ROWS as [y, colour, n] (y)}
  <path d="M-36 {y}H36" stroke="#b45309" stroke-width="2" />
  {#each { length: n }, i (i)}
    <ellipse cx={-29 + i * 9.5} cy={y} rx="4.8" ry="4.6" fill={colour} />
  {/each}
  {#each { length: 6 - n }, i (i)}
    <ellipse cx={29 - i * 9.5} cy={y} rx="4.8" ry="4.6" fill={colour} opacity="0.45" />
  {/each}
{/each}
