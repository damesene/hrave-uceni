<svelte:options namespace="svg" />

<script lang="ts">
  /** Home: a treehouse with a roof, a window and a ladder down; a railing in front of the owl. */
  let { part }: { part: 'back' | 'front' } = $props();
</script>

{#if part === 'back'}
  <rect x="84" y="66" width="232" height="180" fill="#d97706" />
  {#each [96, 126, 156, 186, 216, 246, 276, 306] as y (y)}
    <path d="M84 {y}H316" stroke="#b45309" stroke-width="2.5" />
  {/each}
  <path d="M64 72L200 -4L336 72Z" fill="#b91c1c" />
  <path
    d="M64 72L200 -4L336 72"
    stroke="#7f1d1d"
    stroke-width="5"
    fill="none"
    stroke-linejoin="round"
  />
  <rect
    x="270"
    y="84"
    width="38"
    height="36"
    rx="3"
    fill="#bae6fd"
    stroke="#78350f"
    stroke-width="5"
  />
  <path d="M289 84V120M270 102H308" stroke="#78350f" stroke-width="3" />
  <rect x="80" y="238" width="240" height="14" rx="3" fill="#92400e" />
  <path
    d="M100 252V300M124 252V300M100 266H124M100 282H124M100 298H124"
    stroke="#a16207"
    stroke-width="4"
  />
{:else}
  <path d="M136 214H264" stroke="#78350f" stroke-width="7" stroke-linecap="round" />
  {#each [146, 170, 194, 218, 242] as x (x)}
    <path d="M{x} 214V240" stroke="#92400e" stroke-width="6" />
  {/each}
  <path d="M136 240H264" stroke="#78350f" stroke-width="5" stroke-linecap="round" />
{/if}
