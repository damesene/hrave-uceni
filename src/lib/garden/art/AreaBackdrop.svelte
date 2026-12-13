<script lang="ts">
  /**
   * The ground behind an area's bed, one drawing per area ("Garden v2"):
   * Záhonek soil inside a little fence, Louka grass with flowers, Jezírko a
   * pond's water and reeds, Sad grass with a path. It fills its box (slice),
   * behind the bed's places; decorative. An area without a drawing of its
   * own (one the data no longer has) gets plain grass.
   */
  let { area }: { area: string } = $props();
</script>

<svg viewBox="0 0 400 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true" data-area={area}>
  {#if area === 'flowerbed'}
    <rect width="400" height="160" fill="#a7d08c" />
    <rect x="10" y="18" width="380" height="132" rx="14" fill="#8a5a33" />
    <rect x="18" y="26" width="364" height="116" rx="10" fill="#9c6a3e" />
    {#each [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as i (i)}
      <path d="M{14 + i * 37} 20v-14l5 -5l5 5v14Z" fill="#e7cfa4" />
    {/each}
    <rect x="8" y="8" width="384" height="5" fill="#d9bb88" />
  {:else if area === 'meadow'}
    <rect width="400" height="160" fill="#9fd27f" />
    <path d="M0 40Q100 20 200 38T400 30V0H0Z" fill="#c4e6a8" />
    {#each [[30, 140], [90, 20], [150, 150], [250, 16], [330, 146], [380, 60], [20, 80]] as [x, y], i (i)}
      <circle cx={x} cy={y} r="5" fill={i % 2 ? '#fde047' : '#ffffff'} />
      <circle cx={x} cy={y} r="2" fill="#f59e0b" />
    {/each}
  {:else if area === 'pond'}
    <rect width="400" height="160" fill="#9fd27f" />
    <ellipse cx="200" cy="84" rx="196" ry="74" fill="#5aa9d6" />
    <ellipse cx="200" cy="84" rx="180" ry="62" fill="#7cc0e4" />
    {#each [12, 24, 376, 388] as x (x)}
      <path d="M{x} 150V96" stroke="#4d8f3a" stroke-width="4" />
      <rect x={x - 4} y="90" width="8" height="20" rx="4" fill="#7c4a1e" />
    {/each}
  {:else if area === 'orchard'}
    <rect width="400" height="160" fill="#93c878" />
    <path d="M170 160Q200 80 186 0H214Q228 80 230 160Z" fill="#e6cf9e" />
    {#each [[40, 30], [360, 34], [60, 140], [340, 138]] as [x, y], i (i)}
      <circle cx={x} cy={y} r="14" fill="#6fae55" />
    {/each}
  {:else}
    <rect class="plain" width="400" height="160" fill="#9fd27f" />
  {/if}
</svg>

<style>
  svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    border-radius: inherit;
  }
</style>
