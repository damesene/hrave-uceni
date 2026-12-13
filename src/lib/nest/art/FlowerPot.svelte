<svelte:options namespace="svg" />

<!-- Decoration (spot floor-right): a flower in a clay pot. -->
<path d="M0 -24V-52" stroke="#16a34a" stroke-width="3" />
<path d="M0 -36Q-12 -44 -14 -34Q-6 -30 0 -36Z" fill="#22c55e" />
<path d="M0 -40Q12 -48 14 -38Q6 -34 0 -40Z" fill="#22c55e" />
{#each [0, 60, 120, 180, 240, 300] as a (a)}
  <ellipse cx="0" cy="-61" rx="5" ry="8" fill="#f472b6" transform="rotate({a} 0 -54)" />
{/each}
<circle cx="0" cy="-54" r="5" fill="#facc15" />
<path d="M-14 -24H14L10 0H-10Z" fill="#c2410c" />
<rect x="-16" y="-28" width="32" height="7" rx="2" fill="#ea580c" />
