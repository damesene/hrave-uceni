<svelte:options namespace="svg" />

<script lang="ts">
  /** Visitor: a jay with blue wing stripes, standing on (0, 0), breathing slowly (`still` leaves it off). */
  let { still = false }: { still?: boolean } = $props();
</script>

<g class="body" class:move={!still}>
  <path d="M-34 -20L-14 -14L-14 -24Z" fill="#1f2937" />
  <ellipse cx="0" cy="-20" rx="19" ry="15" fill="#d6a88a" />
  <path d="M-12 -26Q2 -16 10 -26Q0 -32 -12 -26Z" fill="#334155" />
  <path d="M-8 -24l4 6M-3 -25l4 6M2 -25l4 6" stroke="#3b82f6" stroke-width="2.4" />
  <circle cx="16" cy="-33" r="10" fill="#d6a88a" />
  <path d="M10 -42Q16 -48 22 -42" stroke="#f5f5f4" stroke-width="4" stroke-linecap="round" />
  <path d="M14 -34Q20 -30 22 -36" stroke="#1f2937" stroke-width="2" fill="none" />
  <circle cx="19" cy="-35" r="2" style="fill: var(--icon-ink-ink, #1e293b)" />
  <path d="M25 -32L33 -30L25 -28Z" fill="#334155" />
  <path d="M-2 -6V0M6 -6V0" stroke="#78716c" stroke-width="2.4" stroke-linecap="round" />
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
