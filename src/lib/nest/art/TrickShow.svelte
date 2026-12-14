<svelte:options namespace="svg" />

<script lang="ts">
  import { TRICK_SHOUTS } from '#lib/icons/glyphs.js';
  import type { TrickName } from '#lib/nest/catalogue.js';
  import { TRICK_MS, TRICKS, type Particle } from '#lib/nest/tricks.js';

  /**
   * A trick's show around the owl in the nest scene (400 × 300 units): its
   * particles burst out from her and fade, and her shout pops up in a bubble
   * over her head. Transforms and opacity only, on the drawing's own groups.
   * Reduced motion: no burst, the particles and the shout stand still around
   * her for the show's time (the page takes it away), so the child still sees
   * that something happened. Decorative.
   */
  interface Props {
    trick: TrickName;
    /** The owl's middle in scene units. */
    x?: number;
    y?: number;
  }

  let { trick, x = 200, y = 168 }: Props = $props();

  const show = $derived(TRICKS[trick]);
  const shout = $derived(TRICK_SHOUTS[show.shout]);
  const half = $derived(shout.w / 2 + 12);

  /** Where each particle flies to, around the owl (scene units from her middle). */
  const SPOTS = [
    [-104, -62, 0],
    [-122, 6, 0.08],
    [-92, 66, 0.16],
    [96, -70, 0.04],
    [124, 0, 0.12],
    [100, 60, 0.2],
    [-48, -100, 0.1],
    [56, -104, 0.18],
  ] as const;

  const COLOURS: Record<Particle, readonly string[]> = {
    hearts: ['#f43f5e', '#f472b6', '#fb7185'],
    sparkles: ['#facc15', '#fde047', '#fbbf24'],
    notes: ['#7c3aed', '#2563eb', '#db2777'],
    stars: ['#f59e0b', '#facc15', '#fb923c'],
    rings: ['#38bdf8', '#a78bfa', '#34d399'],
  };
</script>

{#snippet particle(kind: Particle, colour: string)}
  {#if kind === 'hearts'}
    <path
      d="M0 9C-14 0-16-10-8-13C-4-14.5-1-12 0-9C1-12 4-14.5 8-13C16-10 14 0 0 9Z"
      fill={colour}
    />
  {:else if kind === 'sparkles'}
    <path d="M0-14Q2-2 14 0Q2 2 0 14Q-2 2-14 0Q-2-2 0-14Z" fill={colour} />
  {:else if kind === 'notes'}
    <ellipse cx="-4" cy="8" rx="6" ry="4.5" fill={colour} transform="rotate(-20 -4 8)" />
    <rect x="0.5" y="-12" width="3" height="20" fill={colour} />
    <path d="M3.5-12Q12-8 10 0Q9-5 3.5-6Z" fill={colour} />
  {:else if kind === 'stars'}
    <path d="M0-13L3.8-4.2L13-4L5.8 2L8.2 11L0 6L-8.2 11L-5.8 2L-13-4L-3.8-4.2Z" fill={colour} />
  {:else}
    <path
      d="M-12-4Q0-14 12-4M-8 3Q0-4 8 3"
      fill="none"
      stroke={colour}
      stroke-width="3.5"
      stroke-linecap="round"
    />
  {/if}
{/snippet}

<g
  class="trick-show"
  data-testid="trick-show"
  data-trick={trick}
  data-particle={show.particle}
  style:--show="{TRICK_MS + 200}ms"
>
  {#each SPOTS as [dx, dy, wait], i (i)}
    <g transform="translate({x} {y})">
      <g
        class="particle"
        style:--dx="{dx}px"
        style:--dy="{dy}px"
        style:--wait="{wait}s"
        data-particle={show.particle}
      >
        {@render particle(show.particle, COLOURS[show.particle][i % 3])}
      </g>
    </g>
  {/each}
  <!-- The shout up left of her head (her greeting's bubble is up right), its text a
       path (glyphs.ts), in a bubble sized to it. -->
  <g transform="translate({x - 74} {y - 100})">
    <g class="shout" data-testid="trick-shout" data-words={show.words}>
      <path d="M18 14L30 30L4 16Z" fill="#fff" />
      <rect x={-half} y="-20" width={half * 2} height="40" rx="18" fill="#fff" />
      <path d={shout.d} fill="#6d28d9" />
    </g>
  </g>
</g>

<style>
  .trick-show :global(g) {
    transform-box: view-box;
  }
  /* Its resting place is out around the owl: what reduced motion shows. */
  .particle {
    transform: translate(var(--dx), var(--dy));
    animation: trickBurst var(--show) ease-out var(--wait) both;
  }
  .shout {
    animation: trickShout var(--show) ease-out both;
  }

  /* Out from the owl, a turn and a bob, and gone before the show ends. */
  @keyframes trickBurst {
    0% {
      transform: translate(0, 0) scale(0.2) rotate(0);
      opacity: 0;
    }
    18% {
      opacity: 1;
    }
    55% {
      transform: translate(var(--dx), var(--dy)) scale(1.15) rotate(25deg);
      opacity: 1;
    }
    85%,
    100% {
      transform: translate(calc(var(--dx) * 1.2), calc(var(--dy) * 1.2 - 16px)) scale(0.9)
        rotate(-10deg);
      opacity: 0;
    }
  }
  @keyframes trickShout {
    0% {
      transform: scale(0);
      opacity: 0;
    }
    12% {
      transform: scale(1.2);
      opacity: 1;
    }
    20%,
    80% {
      transform: scale(1);
      opacity: 1;
    }
    92%,
    100% {
      transform: scale(0.9);
      opacity: 0;
    }
  }

  /* Reduced motion: the still picture (global.css would end the burst at its gone frame). */
  @media (prefers-reduced-motion: reduce) {
    .particle,
    .shout {
      animation: none;
    }
  }
</style>
