<svelte:options namespace="svg" />

<!-- Food: a cookie with chocolate drops. -->
<circle cx="0" cy="0" r="16" fill="#d97706" />
<circle cx="0" cy="0" r="13" fill="#f59e0b" />
{#each [[-6, -5], [5, -7], [7, 4], [-4, 6], [0, -1]] as [x, y] (`${x} ${y}`)}
  <circle cx={x} cy={y} r="2.4" fill="#78350f" />
{/each}
