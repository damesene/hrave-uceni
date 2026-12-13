<svelte:options namespace="svg" />

<script lang="ts">
  /** Visitor: a hare with long ears, standing on (0, 0), breathing slowly (`still` leaves it off). */
  let { still = false }: { still?: boolean } = $props();
</script>

<g class="body" class:move={!still}>
  <ellipse cx="-4" cy="-16" rx="20" ry="16" fill="#a8a29e" />
  <circle cx="-24" cy="-16" r="6" fill="#f5f5f4" />
  <ellipse cx="8" cy="-10" rx="9" ry="9" fill="#d6d3d1" />
  <circle cx="16" cy="-34" r="11" fill="#a8a29e" />
  <path d="M10 -42Q4 -70 12 -70Q18 -66 16 -44Z" fill="#a8a29e" />
  <path d="M18 -44Q22 -70 28 -66Q32 -60 22 -42Z" fill="#a8a29e" />
  <path d="M11 -46Q8 -64 12 -64Q14 -60 14 -46Z" fill="#fbcfe8" />
  <circle cx="20" cy="-36" r="2.2" style="fill: var(--icon-ink-ink, #1e293b)" />
  <circle cx="26" cy="-30" r="1.8" fill="#f472b6" />
  <ellipse cx="6" cy="-1" rx="9" ry="3" fill="#a8a29e" />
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
