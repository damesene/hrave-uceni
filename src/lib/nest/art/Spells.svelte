<svelte:options namespace="svg" />

<script lang="ts">
  import type { SpellId } from '../spells.js';

  /**
   * Spells for the day over the nest (scene units, 400 × 300): fireworks,
   * bubbles, balloons, confetti, a rainbow. Each moves on `.move` and its
   * keyframes end where they start, so reduced motion (every animation ended
   * at once) shows the same picture still; `still` leaves the motion off (a
   * shop card).
   */
  let { spells, still = false }: { spells: readonly SpellId[]; still?: boolean } = $props();

  const has = (id: SpellId) => spells.includes(id);
  const COLORS = ['#ef4444', '#f59e0b', '#facc15', '#22c55e', '#3b82f6', '#a855f7', '#ec4899'];
  const BURSTS = [
    { x: 78, y: 58, r: 26, delay: 0 },
    { x: 318, y: 48, r: 30, delay: 0.9 },
    { x: 205, y: 34, r: 20, delay: 1.7 },
  ];
  const RAYS = Array.from({ length: 10 }, (_, i) => (i * Math.PI * 2) / 10);
  const BUBBLES = [
    { x: 40, y: 250, r: 9, delay: 0 },
    { x: 95, y: 270, r: 6, delay: 1.2 },
    { x: 300, y: 262, r: 10, delay: 0.6 },
    { x: 352, y: 240, r: 7, delay: 2.1 },
    { x: 150, y: 120, r: 8, delay: 1.6 },
    { x: 262, y: 110, r: 6, delay: 2.6 },
  ];
  const BALLOONS = [
    { x: 46, y: 96, color: '#ef4444', delay: 0 },
    { x: 352, y: 88, color: '#3b82f6', delay: 0.8 },
    { x: 330, y: 132, color: '#facc15', delay: 1.6 },
  ];
  const CONFETTI = Array.from({ length: 28 }, (_, i) => ({
    x: 12 + ((i * 137) % 376),
    y: 10 + ((i * 89) % 150),
    turn: (i * 47) % 180,
    color: COLORS[i % COLORS.length],
    delay: (i % 7) * 0.35,
  }));
  const BANDS = ['#ef4444', '#f59e0b', '#facc15', '#22c55e', '#3b82f6', '#a855f7'];
</script>

{#if has('rainbow')}
  <g class="spell" data-spell="rainbow" opacity="0.8">
    {#each BANDS as color, i (color)}
      <path
        d="M{30 + i * 7} 210 A{170 - i * 7} {170 - i * 7} 0 0 1 {370 - i * 7} 210"
        fill="none"
        stroke={color}
        stroke-width="7"
        class="shimmer"
        class:move={!still}
        style:animation-delay="{i * 0.3}s"
      />
    {/each}
  </g>
{/if}
{#if has('fireworks')}
  <g class="spell" data-spell="fireworks">
    {#each BURSTS as burst, b (b)}
      <g transform="translate({burst.x} {burst.y})">
        <g class="burst" class:move={!still} style:animation-delay="{burst.delay}s">
          {#each RAYS as angle, i (i)}
            <line
              x1={Math.cos(angle) * burst.r * 0.35}
              y1={Math.sin(angle) * burst.r * 0.35}
              x2={Math.cos(angle) * burst.r}
              y2={Math.sin(angle) * burst.r}
              stroke={COLORS[(b * 3 + i) % COLORS.length]}
              stroke-width="3"
              stroke-linecap="round"
            />
          {/each}
          <circle r="3" fill="#fde68a" />
        </g>
      </g>
    {/each}
  </g>
{/if}
{#if has('balloons')}
  <g class="spell" data-spell="balloons">
    {#each BALLOONS as balloon, i (i)}
      <g transform="translate({balloon.x} {balloon.y})">
        <g class="bob" class:move={!still} style:animation-delay="{balloon.delay}s">
          <path d="M0 22 Q-4 34 2 46" fill="none" stroke="#475569" stroke-width="1.5" />
          <ellipse rx="14" ry="18" fill={balloon.color} />
          <path d="M-2 18 L2 18 L0 23 Z" fill={balloon.color} />
          <ellipse cx="-5" cy="-7" rx="3.5" ry="6" fill="#fff" opacity="0.45" />
        </g>
      </g>
    {/each}
  </g>
{/if}
{#if has('bubbles')}
  <g class="spell" data-spell="bubbles">
    {#each BUBBLES as bubble, i (i)}
      <g transform="translate({bubble.x} {bubble.y})">
        <g class="rise" class:move={!still} style:animation-delay="{bubble.delay}s">
          <circle
            r={bubble.r}
            fill="#bae6fd"
            fill-opacity="0.35"
            stroke="#38bdf8"
            stroke-width="1.5"
          />
          <circle cx={-bubble.r * 0.35} cy={-bubble.r * 0.35} r={bubble.r * 0.25} fill="#fff" />
        </g>
      </g>
    {/each}
  </g>
{/if}
{#if has('confetti')}
  <g class="spell" data-spell="confetti">
    {#each CONFETTI as bit, i (i)}
      <g transform="translate({bit.x} {bit.y})">
        <rect
          class="flutter"
          class:move={!still}
          style:animation-delay="{bit.delay}s"
          x="-3"
          y="-1.5"
          width="6"
          height="3"
          rx="1"
          fill={bit.color}
          transform="rotate({bit.turn})"
        />
      </g>
    {/each}
  </g>
{/if}

<style>
  .burst {
    transform-box: fill-box;
    transform-origin: center;
  }
  .burst.move {
    animation: burst 2.6s ease-in-out infinite;
  }
  @keyframes burst {
    0%,
    100% {
      transform: scale(1);
    }
    50% {
      transform: scale(0.75);
    }
  }
  .bob.move {
    animation: bob 3.4s ease-in-out infinite;
  }
  @keyframes bob {
    0%,
    100% {
      transform: translate(0, 0);
    }
    50% {
      transform: translate(0, -8px);
    }
  }
  .rise.move {
    animation: rise 4s ease-in-out infinite;
  }
  @keyframes rise {
    0%,
    100% {
      transform: translate(0, 0);
    }
    50% {
      transform: translate(4px, -22px);
    }
  }
  .flutter.move {
    animation: flutter 3s ease-in-out infinite;
  }
  @keyframes flutter {
    0%,
    100% {
      translate: 0 0;
    }
    50% {
      translate: 3px 10px;
    }
  }
  .shimmer.move {
    animation: shimmer 4s ease-in-out infinite;
  }
  @keyframes shimmer {
    0%,
    100% {
      stroke-opacity: 1;
    }
    50% {
      stroke-opacity: 0.6;
    }
  }
</style>
