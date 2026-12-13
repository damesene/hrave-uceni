<svelte:options namespace="svg" />

<script lang="ts">
  /**
   * a krmelec, the wooden feeding rack at the forest edge for deer and
   * hare, standing on (0, 0), about 190 wide and 160 high: four posts, a
   * little gable roof of boards, a slatted rack full of hay (a few stalks
   * sway on `.move`) and a trough below it, with the food poured in (hay or
   * carrots) when there is some.
   */
  let { food = null, still = false }: { food?: string | null; still?: boolean } = $props();
</script>

<!-- back posts -->
<path d="M-62 0V-104M62 0V-104" stroke="#6b3f1f" stroke-width="9" stroke-linecap="round" />
<!-- the trough -->
<path d="M-66 -34H66L60 -12H-60Z" fill="#8b5a2b" />
<path d="M-66 -34H66" stroke="#6b3f1f" stroke-width="4" stroke-linecap="round" />
{#if food === 'carrot'}
  {#each [-40, -18, 6, 30] as x, i (i)}
    <path d="M{x} -36L{x + 16} -40L{x + 14} -34Z" fill="#ea580c" />
    <path d="M{x + 16} -40l5 -5M{x + 16} -40l6 0" stroke="#16a34a" stroke-width="2.5" />
  {/each}
{:else if food}
  <path d="M-50 -36Q-40 -46 -28 -38Q-16 -48 -2 -38Q10 -46 24 -38Q38 -46 52 -36Z" fill="#ca8a04" />
{/if}
<!-- the hay rack: a V of slats with hay heaped in it -->
<path d="M-58 -104Q-30 -128 0 -120Q30 -128 58 -104L30 -56H-30Z" fill="#eab308" />
<g class="stalks" class:move={!still}>
  <path
    d="M-44 -112L-52 -126M-20 -120L-24 -136M8 -120L12 -138M34 -116L44 -128M-4 -122L-6 -132"
    stroke="#ca8a04"
    stroke-width="3"
    stroke-linecap="round"
  />
</g>
<path
  d="M-58 -104L-30 -56M-40 -104L-20 -56M-20 -104L-10 -56M0 -104V-56M20 -104L10 -56M40 -104L20 -56M58 -104L30 -56"
  stroke="#8b5a2b"
  stroke-width="5"
  stroke-linecap="round"
/>
<path d="M-60 -104H60M-30 -56H30" stroke="#6b3f1f" stroke-width="6" stroke-linecap="round" />
<!-- front posts -->
<path d="M-78 2V-108M78 2V-108" stroke="#8b5a2b" stroke-width="11" stroke-linecap="round" />
<!-- the roof -->
<path d="M-98 -106L0 -162L98 -106L88 -98L0 -148L-88 -98Z" fill="#5b3a1c" />
<path d="M-88 -98L0 -148L88 -98L80 -104L0 -150L-80 -104Z" fill="#7c4a24" />
<path
  d="M-70 -112L-62 -104M-46 -126L-38 -118M-22 -140L-14 -132M22 -140L14 -132M46 -126L38 -118M70 -112L62 -104"
  stroke="#3f2611"
  stroke-width="2.5"
  stroke-linecap="round"
/>
<path
  d="M-10 -158L0 -168L10 -158"
  stroke="#3f2611"
  stroke-width="5"
  fill="none"
  stroke-linecap="round"
/>

<style>
  .stalks {
    transform-box: fill-box;
    transform-origin: 50% 100%;
  }
  .move {
    animation: stalks 4s ease-in-out infinite;
  }
  @keyframes stalks {
    0%,
    100% {
      transform: skewX(0deg);
    }
    50% {
      transform: skewX(-6deg);
    }
  }
</style>
