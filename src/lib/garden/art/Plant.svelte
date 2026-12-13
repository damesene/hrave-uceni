<svelte:options namespace="svg" />

<script lang="ts">
  import type { Seed } from '../seeds.js';
  import type { Stage } from '../garden.js';

  /**
   * A plant in its plot, around the ground's middle (0, 0), at most 80 wide
   * and 92 high: a seed in a mound, a sprout, a young plant and the grown
   * flower, bush or tree of its seed, with the fruit waiting on it. A grown
   * plant sways on `.move`; `still` leaves it off (reduced motion ends it on
   * the same picture).
   */
  let {
    seed,
    stage,
    fruit = 0,
    still = false,
  }: { seed: Seed; stage: Stage; fruit?: number; still?: boolean } = $props();

  const c = $derived(seed.colors);
  /** Where fruit hangs on a grown tree's crown or a bush, up to 3 (a care bonus never shows extra). */
  const TREE_FRUIT = [
    [-14, -58],
    [12, -50],
    [2, -72],
  ];
  const BUSH_FRUIT = [
    [-12, -16],
    [10, -22],
    [0, -30],
  ];
</script>

<ellipse cx="0" cy="0" rx="26" ry="6" fill="#7c4a24" />
{#if stage === 'seed'}
  <ellipse cx="0" cy="-3" rx="14" ry="6" fill="#92582b" />
  <ellipse cx="2" cy="-7" rx="4" ry="3" fill="#e9c46a" />
{:else if stage === 'sprout'}
  <path d="M0 0V-16" stroke={c.leaf} stroke-width="3" stroke-linecap="round" />
  <path d="M0 -12Q-12 -22 -14 -12Q-6 -8 0 -12Z" fill={c.leaf} />
  <path d="M0 -14Q12 -24 14 -14Q6 -10 0 -14Z" fill={c.leaf} />
{:else if stage === 'young'}
  {#if seed.kind === 'tree'}
    <path d="M-3 0H3L2 -34H-2Z" fill="#8b5a2b" />
    <circle cx="0" cy="-42" r="15" fill={c.leaf} />
  {:else if seed.kind === 'bush'}
    <circle cx="-8" cy="-10" r="10" fill={c.leaf} />
    <circle cx="8" cy="-12" r="11" fill={c.leaf} />
  {:else}
    <path d="M0 0V-30" stroke={c.leaf} stroke-width="3" stroke-linecap="round" />
    <path d="M0 -14Q-12 -22 -14 -12Q-6 -8 0 -14Z" fill={c.leaf} />
    <ellipse cx="0" cy="-34" rx="5" ry="7" fill={c.bloom} stroke="#94a3b8" stroke-width="1" />
  {/if}
{:else}
  <g class="plant" class:move={!still}>
    {#if seed.kind === 'tree'}
      <path d="M-5 0H5L3 -42H-3Z" fill="#7a4a22" />
      <path d="M0 -30L-10 -40M0 -34L9 -44" stroke="#7a4a22" stroke-width="3" />
      {#if seed.id === 'oak'}
        <circle cx="-16" cy="-58" r="17" fill={c.leaf} />
        <circle cx="16" cy="-58" r="17" fill={c.leaf} />
        <circle cx="0" cy="-74" r="18" fill={c.leaf} />
        <circle cx="0" cy="-56" r="16" fill="#2f6b24" opacity="0.35" />
      {:else}
        <circle cx="0" cy="-62" r="26" fill={c.leaf} />
        <circle cx="-12" cy="-70" r="8" fill="#ffffff" opacity="0.18" />
      {/if}
      {#each TREE_FRUIT.slice(0, fruit) as [x, y], i (i)}
        {#if seed.id === 'cherry'}
          <path
            d="M{x} {y - 9}L{x - 3} {y}M{x} {y - 9}L{x + 4} {y}"
            stroke="#3f6212"
            stroke-width="1.5"
          />
          <circle cx={x - 3} cy={y} r="4" fill={c.bloom} />
          <circle cx={x + 4} cy={y + 1} r="4" fill={c.bloom} />
        {:else}
          <circle cx={x} cy={y} r="6.5" fill={c.bloom} />
          <path d="M{x} {y - 6}l2 -4" stroke="#3f6212" stroke-width="1.6" />
        {/if}
      {/each}
    {:else if seed.kind === 'bush'}
      <circle cx="-14" cy="-14" r="14" fill={c.leaf} />
      <circle cx="14" cy="-16" r="15" fill={c.leaf} />
      <circle cx="0" cy="-26" r="16" fill={c.leaf} />
      {#if seed.fruit}
        {#each BUSH_FRUIT.slice(0, fruit) as [x, y], i (i)}
          <circle cx={x - 2} cy={y} r="3.6" fill={c.bloom} />
          <circle cx={x + 3} cy={y + 1} r="3.6" fill={c.bloom} />
          <circle cx={x} cy={y + 4} r="3.6" fill={c.bloom} />
        {/each}
      {:else}
        {#each BUSH_FRUIT as [x, y], i (i)}
          <circle cx={x} cy={y} r="5.5" fill={c.bloom} />
          <circle cx={x} cy={y} r="2" fill="#fde68a" />
        {/each}
      {/if}
    {:else}
      <path d="M0 0V-46" stroke={c.leaf} stroke-width="3.4" stroke-linecap="round" />
      <path d="M0 -16Q-16 -26 -18 -14Q-8 -10 0 -16Z" fill={c.leaf} />
      <path d="M0 -24Q16 -34 18 -22Q8 -18 0 -24Z" fill={c.leaf} />
      {#if seed.id === 'tulip'}
        <path d="M-10 -58Q-11 -44 0 -42Q11 -44 10 -58L5 -52L0 -60L-5 -52Z" fill={c.bloom} />
      {:else}
        {@const big = seed.id === 'sunflower'}
        {#each [0, 45, 90, 135, 180, 225, 270, 315] as a (a)}
          <ellipse
            cx="0"
            cy={big ? -64 : -59}
            rx={big ? 5 : 4}
            ry={big ? 9 : 7}
            fill={c.bloom}
            stroke="#cbd5e1"
            stroke-width={big ? 0 : 0.8}
            transform="rotate({a} 0 {big ? -52 : -50})"
          />
        {/each}
        <circle cx="0" cy={big ? -52 : -50} r={big ? 7 : 4.5} fill={c.centre} />
      {/if}
    {/if}
  </g>
{/if}

<style>
  .plant {
    transform-box: fill-box;
    transform-origin: 50% 100%;
  }
  .move {
    animation: sway 4s ease-in-out infinite;
  }
  @keyframes sway {
    0%,
    100% {
      transform: rotate(0);
    }
    50% {
      transform: rotate(2deg);
    }
  }
</style>
