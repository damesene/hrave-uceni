<svelte:options namespace="svg" />

<script lang="ts">
  /**
   * The beehive standing on (0, 0), about 44 × 62 (owner, 2026-12-14: it
   * does something): a straw skep on two legs, two bees around it. Built in
   * the world, it pollinates Louka and gives honey (`src/lib/world/things.ts`).
   * The bees drift on `.move` and end where they start.
   */
  let { still = false }: { still?: boolean } = $props();
</script>

<rect x="-16" y="-22" width="4" height="22" fill="#8a5326" />
<rect x="12" y="-22" width="4" height="22" fill="#8a5326" />
<path d="M-22 -20Q-24 -56 0 -62Q24 -56 22 -20Z" fill="#f2b84b" stroke="#a16207" stroke-width="2" />
<path d="M-21 -32H21M-19 -44H19M-12 -54H12" stroke="#c98a1c" stroke-width="2" fill="none" />
<ellipse cx="0" cy="-26" rx="4" ry="3" fill="#5b3a12" />
{#each [[-24, -58, 0], [20, -40, 1]] as [x, y, i] (i)}
  <g transform="translate({x} {y})">
    <g class="bee" class:move={!still} style="--d: {i * -1.6}s">
      <ellipse cx="0" cy="0" rx="5" ry="3.6" fill="#facc15" stroke="#422006" stroke-width="1" />
      <path d="M-1 -3.4V3.4M2 -3V3" stroke="#422006" stroke-width="1.4" />
      <ellipse cx="-1" cy="-4.5" rx="3" ry="2" fill="#e0f2fe" opacity="0.9" />
    </g>
  </g>
{/each}

<style>
  .bee {
    transform-box: view-box;
  }
  .move {
    animation: buzz 3.2s ease-in-out var(--d) infinite;
  }
  @keyframes buzz {
    0%,
    100% {
      transform: translate(0, 0);
    }
    33% {
      transform: translate(4px, -3px);
    }
    66% {
      transform: translate(-3px, 2px);
    }
  }
</style>
