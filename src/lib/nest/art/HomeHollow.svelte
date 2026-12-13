<svelte:options namespace="svg" />

<script lang="ts">
  /** Home: a hollow in a big tree, with a little round door in the trunk. */
  let { part }: { part: 'back' | 'front' } = $props();
</script>

{#if part === 'back'}
  <path d="M100 0H300Q292 150 310 300H90Q108 150 100 0Z" fill="#8b5a2b" />
  <path
    d="M118 30Q124 80 116 120M286 60Q280 110 288 160M130 250Q126 270 132 290"
    stroke="#6b4423"
    stroke-width="3"
    fill="none"
    stroke-linecap="round"
  />
  <ellipse cx="200" cy="160" rx="74" ry="92" fill="#3b2412" />
  <ellipse cx="200" cy="160" rx="74" ry="92" fill="none" stroke="#6b4423" stroke-width="8" />
  <circle cx="124" cy="214" r="17" fill="#b45309" />
  <circle cx="124" cy="214" r="17" fill="none" stroke="#6b4423" stroke-width="4" />
  <path d="M124 197V231M107 214H141" stroke="#92400e" stroke-width="2" />
  <circle cx="133" cy="216" r="2.6" fill="#fbbf24" />
{:else}
  <path d="M126 210Q200 232 274 210Q278 240 270 252H130Q122 240 126 210Z" fill="#8b5a2b" />
  <path
    d="M126 210Q200 232 274 210"
    stroke="#6b4423"
    stroke-width="6"
    fill="none"
    stroke-linecap="round"
  />
{/if}
