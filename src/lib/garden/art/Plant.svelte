<svelte:options namespace="svg" />

<script lang="ts">
  import type { Seed } from '../seeds.js';
  import type { Stage } from '../garden.js';

  /**
   * A plant on the ground's middle (0, 0), one drawing per stage: a seed in
   * a mound, a sprout, a young plant and the grown plant of its seed's shape
   * (`Seed.shape`), with the produce waiting on it. A flower fills about 84 ×
   * 96 units (one cell), a bush 84 × 176 (a column of two cells), a tree is
   * drawn at the flower's size and scaled to 2 × 2 cells. A grown plant sways
   * on `.move`; `still` leaves it off (reduced motion ends it on the same
   * picture). `seed` undefined: a plant whose seed the data no longer has,
   * drawn as a plain green plant (it is never taken away).
   */
  let {
    seed,
    stage,
    produce = 0,
    still = false,
  }: { seed: Seed | undefined; stage: Stage; produce?: number; still?: boolean } = $props();

  const kind = $derived(seed?.kind ?? 'flower');
  const shape = $derived(seed?.shape ?? 'daisy');
  const c = $derived(seed?.colors ?? { bloom: '#86c06a', leaf: '#4d9a3a', centre: '#4d9a3a' });
  /** Bushes are taller (a column), trees bigger (2 × 2): the seed and sprout grow with them. */
  const scale = $derived(kind === 'tree' ? 1.8 : kind === 'bush' ? 1.25 : 1);
  const n = $derived(Math.min(3, Math.max(0, produce)));
  const TREE_FRUIT = [
    [-14, -58],
    [12, -50],
    [2, -72],
  ];
  const BUSH_FRUIT = [
    [-16, -40],
    [14, -70],
    [-6, -100],
  ];
</script>

{#if stage === 'seed'}
  <g transform="scale({scale})">
    <ellipse cx="0" cy="0" rx="26" ry="6" fill="#7c4a24" />
    <ellipse cx="0" cy="-3" rx="14" ry="6" fill="#92582b" />
    <ellipse cx="2" cy="-7" rx="4" ry="3" fill="#e9c46a" />
  </g>
{:else if stage === 'sprout'}
  <g transform="scale({scale})">
    <ellipse cx="0" cy="0" rx="26" ry="6" fill="#7c4a24" />
    <path d="M0 0V-16" stroke={c.leaf} stroke-width="3" stroke-linecap="round" />
    <path d="M0 -12Q-12 -22 -14 -12Q-6 -8 0 -12Z" fill={c.leaf} />
    <path d="M0 -14Q12 -24 14 -14Q6 -10 0 -14Z" fill={c.leaf} />
  </g>
{:else if stage === 'young'}
  <g transform="scale({scale})">
    <ellipse cx="0" cy="0" rx="26" ry="6" fill="#7c4a24" />
    {#if kind === 'tree'}
      <path d="M-3 0H3L2 -34H-2Z" fill="#8b5a2b" />
      <circle cx="0" cy="-42" r="15" fill={c.leaf} />
    {:else if kind === 'bush'}
      <circle cx="-9" cy="-14" r="12" fill={c.leaf} />
      <circle cx="9" cy="-16" r="13" fill={c.leaf} />
      <circle cx="0" cy="-30" r="12" fill={c.leaf} />
    {:else if shape === 'lily'}
      <ellipse cx="0" cy="-4" rx="24" ry="7" fill={c.leaf} />
      <ellipse cx="0" cy="-10" rx="6" ry="5" fill={c.bloom} />
    {:else}
      <path d="M0 0V-30" stroke={c.leaf} stroke-width="3" stroke-linecap="round" />
      <path d="M0 -14Q-12 -22 -14 -12Q-6 -8 0 -14Z" fill={c.leaf} />
      <ellipse cx="0" cy="-34" rx="5" ry="7" fill={c.bloom} stroke="#94a3b8" stroke-width="1" />
    {/if}
  </g>
{:else}
  <ellipse cx="0" cy="0" rx={26 * scale} ry="6" fill="#7c4a24" />
  <g class="plant" class:move={!still} data-shape={shape}>
    {#if kind === 'tree'}
      <g transform="scale(1.8)">
        <path d="M-5 0H5L3 -42H-3Z" fill="#7a4a22" />
        <path d="M0 -30L-10 -40M0 -34L9 -44" stroke="#7a4a22" stroke-width="3" />
        {#if shape === 'oak'}
          <circle cx="-16" cy="-58" r="17" fill={c.leaf} />
          <circle cx="16" cy="-58" r="17" fill={c.leaf} />
          <circle cx="0" cy="-74" r="18" fill={c.leaf} />
          <circle cx="0" cy="-56" r="16" fill="#2f6b24" opacity="0.35" />
          <ellipse cx="-12" cy="-52" rx="2.5" ry="3.4" fill={c.bloom} />
          <ellipse cx="14" cy="-64" rx="2.5" ry="3.4" fill={c.bloom} />
        {:else if shape === 'willow'}
          <circle cx="0" cy="-64" r="24" fill={c.leaf} />
          {#each [-22, -14, -6, 2, 10, 18] as x (x)}
            <path
              d="M{x} -62Q{x - 3} -40 {x + 1} -22"
              stroke={c.bloom}
              stroke-width="3.5"
              stroke-linecap="round"
              fill="none"
            />
          {/each}
        {:else}
          <circle cx="0" cy="-62" r="26" fill={c.leaf} />
          <circle cx="-12" cy="-70" r="8" fill="#ffffff" opacity="0.18" />
        {/if}
        {#each TREE_FRUIT.slice(0, n) as [x, y], i (i)}
          {#if seed?.produce === 'cherry'}
            <path
              d="M{x} {y - 9}L{x - 3} {y}M{x} {y - 9}L{x + 4} {y}"
              stroke="#3f6212"
              stroke-width="1.5"
            />
            <circle cx={x - 3} cy={y} r="4" fill={c.bloom} />
            <circle cx={x + 4} cy={y + 1} r="4" fill={c.bloom} />
          {:else if seed?.produce === 'pear'}
            <path d="M{x} {y - 8}q5 4 4 10q-4 5 -8 0q-1 -6 4 -10Z" fill={c.bloom} />
          {:else}
            <circle cx={x} cy={y} r="6.5" fill={c.bloom} />
            <path d="M{x} {y - 6}l2 -4" stroke="#3f6212" stroke-width="1.6" />
          {/if}
        {/each}
      </g>
    {:else if shape === 'lavender'}
      {#each [-24, -14, -4, 6, 16, 26] as x, i (x)}
        {@const top = -120 - (i % 3) * 18}
        <path
          d="M{x * 0.4} 0Q{x * 0.7} {top / 2} {x} {top}"
          stroke={c.leaf}
          stroke-width="3"
          fill="none"
        />
        {#each [0, 1, 2, 3, 4] as k (k)}
          <ellipse cx={x} cy={top + k * 8} rx="4" ry="5" fill={c.bloom} />
        {/each}
      {/each}
      <path d="M-26 0Q-10 -30 0 -4Q10 -30 26 0Z" fill={c.leaf} />
    {:else if shape === 'reeds'}
      {#each [-22, -10, 2, 14, 24] as x, i (x)}
        {@const top = -130 - (i % 2) * 24}
        <path d="M{x * 0.3} 0L{x} {top}" stroke={c.leaf} stroke-width="3.4" />
        <rect x={x - 4} y={top + 6} width="8" height="26" rx="4" fill={c.bloom} />
        <path
          d="M{x * 0.3} 0Q{x + 12} -50 {x + 16} -80"
          stroke={c.leaf}
          stroke-width="2.4"
          fill="none"
        />
      {/each}
    {:else if kind === 'bush'}
      <circle cx="-16" cy="-26" r="20" fill={c.leaf} />
      <circle cx="16" cy="-30" r="21" fill={c.leaf} />
      <circle cx="-10" cy="-62" r="22" fill={c.leaf} />
      <circle cx="14" cy="-78" r="20" fill={c.leaf} />
      <circle cx="-4" cy="-106" r="22" fill={c.leaf} />
      <circle cx="-14" cy="-110" r="7" fill="#ffffff" opacity="0.16" />
      {#if seed?.produce}
        {#each BUSH_FRUIT.slice(0, n) as [x, y], i (i)}
          <circle cx={x - 3} cy={y} r="4.6" fill={c.bloom} />
          <circle cx={x + 4} cy={y + 1} r="4.6" fill={c.bloom} />
          <circle cx={x} cy={y + 6} r="4.6" fill={c.bloom} />
        {/each}
      {:else}
        {#each BUSH_FRUIT as [x, y], i (i)}
          <circle cx={x} cy={y} r="7" fill={c.bloom} />
          <circle cx={x} cy={y} r="2.6" fill="#fde68a" />
        {/each}
      {/if}
    {:else if shape === 'lily'}
      <ellipse cx="0" cy="-6" rx="36" ry="10" fill="#3b82c4" opacity="0.35" />
      <ellipse cx="0" cy="-6" rx="28" ry="8" fill={c.leaf} />
      <path d="M0 -6L26 -10L24 -4Z" fill="#3b82c4" opacity="0.5" />
      {#each [-60, -30, 0, 30, 60] as a (a)}
        <ellipse cx="0" cy="-26" rx="6" ry="14" fill={c.bloom} transform="rotate({a} 0 -14)" />
      {/each}
      <circle cx="0" cy="-16" r="5" fill={c.centre} />
    {:else if shape === 'iris'}
      <path d="M-8 0Q-12 -40 -6 -70" stroke={c.leaf} stroke-width="5" fill="none" />
      <path d="M8 0Q12 -40 6 -66" stroke={c.leaf} stroke-width="5" fill="none" />
      <path d="M0 0V-60" stroke={c.leaf} stroke-width="3.4" />
      <path d="M0 -62Q-16 -58 -14 -46Q-4 -50 0 -62Z" fill={c.bloom} />
      <path d="M0 -62Q16 -58 14 -46Q4 -50 0 -62Z" fill={c.bloom} />
      <path d="M0 -62Q-7 -78 0 -86Q7 -78 0 -62Z" fill={c.bloom} />
    {:else if shape === 'carrot'}
      {#if n > 0}
        <path d="M-7 -2L0 22L7 -2Z" fill={c.bloom} />
      {/if}
      {#each [-14, -5, 5, 14] as x (x)}
        <path d="M0 -2Q{x} -24 {x * 1.4} -46" stroke={c.leaf} stroke-width="4" fill="none" />
        <circle cx={x * 1.4} cy="-46" r="5" fill={c.leaf} />
      {/each}
      <ellipse cx="0" cy="-2" rx="8" ry="4" fill={c.bloom} />
    {:else if shape === 'strawberry'}
      {#each [-18, 0, 18] as x (x)}
        <path d="M{x} -28q-12 -2 -12 -12q10 -4 12 12Z" fill={c.leaf} />
        <path d="M{x} -28q12 -2 12 -12q-10 -4 -12 12Z" fill={c.leaf} />
        <path d="M{x * 0.5} 0Q{x} -14 {x} -28" stroke={c.leaf} stroke-width="2.4" fill="none" />
      {/each}
      {#each [-12, 10, -1].slice(0, n) as x (x)}
        <path d="M{x - 6} -10q6 18 12 0q-6 -5 -12 0Z" fill={c.bloom} />
      {/each}
      <circle cx="-6" cy="-36" r="4" fill="#ffffff" />
    {:else}
      <path d="M0 0V-46" stroke={c.leaf} stroke-width="3.4" stroke-linecap="round" />
      <path d="M0 -16Q-16 -26 -18 -14Q-8 -10 0 -16Z" fill={c.leaf} />
      <path d="M0 -24Q16 -34 18 -22Q8 -18 0 -24Z" fill={c.leaf} />
      {#if shape === 'tulip'}
        <path d="M-10 -58Q-11 -44 0 -42Q11 -44 10 -58L5 -52L0 -60L-5 -52Z" fill={c.bloom} />
      {:else}
        {@const big = shape === 'sunflower'}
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
        {#if big && n > 0}
          {#each [-3, 3, 0].slice(0, n) as x, i (i)}
            <ellipse cx={x} cy={-52 + (i - 1) * 3} rx="1.4" ry="2.2" fill="#f5e6c8" />
          {/each}
        {/if}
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
