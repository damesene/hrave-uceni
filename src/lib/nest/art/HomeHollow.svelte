<svelte:options namespace="svg" />

<script lang="ts">
  /**
   * Home: a hollow in a big tree, with a little round door in the trunk. In
   * the nest the trunk fills the scene; `outside` (the owl's world) draws it
   * as the world tree's own trunk swelling round the hollow, joining the
   * trunk below and forking into the crown above, so it is not a slab.
   */
  let { part, outside = false }: { part: 'back' | 'front'; outside?: boolean } = $props();
</script>

{#if part === 'back'}
  {#if outside}
    <!-- two limbs forking into the crown, then the swollen trunk round the hollow -->
    <path
      d="M182 36Q170 6 150 -10M218 36Q232 8 252 -6"
      stroke="#8b5a2b"
      stroke-width="20"
      fill="none"
      stroke-linecap="round"
    />
    <path
      d="M156 310C118 274 90 222 92 160C94 96 126 46 170 16H230C274 46 306 96 308 160C310 222 282 274 244 310Z"
      fill="#8b5a2b"
    />
    <path
      d="M112 110Q104 150 110 196M290 120Q298 160 288 210M176 272Q170 290 174 306"
      stroke="#6b4423"
      stroke-width="3"
      fill="none"
      stroke-linecap="round"
    />
  {:else}
    <path d="M100 0H300Q292 150 310 300H90Q108 150 100 0Z" fill="#8b5a2b" />
    <path
      d="M118 30Q124 80 116 120M286 60Q280 110 288 160M130 250Q126 270 132 290"
      stroke="#6b4423"
      stroke-width="3"
      fill="none"
      stroke-linecap="round"
    />
  {/if}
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
