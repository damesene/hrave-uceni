<svelte:options namespace="svg" />

<script lang="ts">
  /** Visitor: a sparrow, standing on (0, 0), breathing slowly (`still` leaves it off). */
  let { still = false }: { still?: boolean } = $props();
</script>

<g class="body" class:move={!still}>
  <path d="M-30 -18L-14 -14L-14 -22Z" fill="#78350f" />
  <ellipse cx="0" cy="-18" rx="18" ry="14" fill="#a16207" />
  <ellipse cx="4" cy="-12" rx="12" ry="8" fill="#f5f5f4" />
  <path d="M-12 -24Q0 -16 8 -24Q0 -30 -12 -24Z" fill="#78350f" />
  <circle cx="16" cy="-30" r="10" fill="#a16207" />
  <path d="M10 -38Q16 -42 24 -36" stroke="#78350f" stroke-width="4" stroke-linecap="round" />
  <circle cx="19" cy="-31" r="2" style="fill: var(--icon-ink-ink, #1e293b)" />
  <path d="M25 -29L32 -27L25 -25Z" fill="#f59e0b" />
  <path d="M-2 -4V0M6 -4V0" stroke="#f59e0b" stroke-width="2.4" stroke-linecap="round" />
</g>

<style>
  .body {
    transform-box: fill-box;
    transform-origin: 50% 100%;
  }
  .move {
    animation: breathe 3.2s ease-in-out infinite;
  }
  @keyframes breathe {
    0%,
    100% {
      transform: scale(1);
    }
    50% {
      transform: scale(1.03, 0.97);
    }
  }
</style>
