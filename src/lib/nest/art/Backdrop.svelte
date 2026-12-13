<svelte:options namespace="svg" />

<!-- The nest scene's own sky and its two branches: the top one things hang from,
     the bottom one the home and the floor things stand on. -->
<rect class="sky" x="0" y="0" width="400" height="300" rx="24" />
<path d="M-10 8Q120 22 220 12Q320 2 410 16V28Q320 16 220 26Q120 36 -10 22Z" fill="#92400e" />
{#each [[40, 24], [130, 30], [250, 20], [350, 24]] as [x, y] (x)}
  <path d="M{x} {y}q10 14 24 8q-6-16-24-8Z" fill="#22c55e" />
{/each}
<path d="M-10 240Q200 232 410 244V262Q200 252 -10 258Z" fill="#92400e" />
<path d="M60 250l-14 22M330 252l18 20" stroke="#92400e" stroke-width="5" stroke-linecap="round" />

<style>
  .sky {
    fill: #e0f2fe;
  }
  :global(body:is(.evening, .night)) .sky {
    fill: #1e2a4a;
  }
</style>
