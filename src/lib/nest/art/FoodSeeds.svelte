<svelte:options namespace="svg" />

<!-- Food: a little bowl of sunflower seeds. -->
<path d="M-18 -2H18Q16 14 0 14Q-16 14 -18 -2Z" fill="#60a5fa" />
{#each [[-10, -6, -20], [-3, -9, 15], [4, -6, -10], [11, -7, 25], [-6, -12, 40], [5, -13, -30]] as [x, y, r] (`${x} ${y}`)}
  <ellipse
    cx={x}
    cy={y}
    rx="3"
    ry="5.5"
    fill="#fef3c7"
    stroke="#78350f"
    stroke-width="1.4"
    transform="rotate({r} {x} {y})"
  />
{/each}
<path d="M-18 -2H18" stroke="#2563eb" stroke-width="3" stroke-linecap="round" />
