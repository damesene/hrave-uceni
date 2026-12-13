<svelte:options namespace="svg" />

<script lang="ts">
  /** Visitor: a young deer (srnka), standing on (0, 0), breathing slowly (`still` leaves it off). */
  let { still = false }: { still?: boolean } = $props();
</script>

<g class="body" class:move={!still}>
  <ellipse cx="-4" cy="-30" rx="22" ry="13" fill="#b45309" />
  <circle cx="-12" cy="-32" r="2" fill="#fef3c7" />
  <circle cx="-2" cy="-28" r="2" fill="#fef3c7" />
  <circle cx="6" cy="-34" r="2" fill="#fef3c7" />
  <path
    d="M-20 -22V0M-12 -20V0M6 -20V0M14 -22V0"
    stroke="#92400e"
    stroke-width="4"
    stroke-linecap="round"
  />
  <path d="M10 -36Q16 -50 18 -56" stroke="#b45309" stroke-width="9" stroke-linecap="round" />
  <ellipse cx="24" cy="-58" rx="10" ry="8" fill="#b45309" />
  <ellipse cx="14" cy="-66" rx="6" ry="3.5" fill="#92400e" transform="rotate(-30 14 -66)" />
  <ellipse cx="28" cy="-68" rx="6" ry="3.5" fill="#92400e" transform="rotate(30 28 -68)" />
  <circle cx="26" cy="-60" r="2" style="fill: var(--icon-ink-ink, #1e293b)" />
  <circle cx="33" cy="-55" r="2" style="fill: var(--icon-ink-ink, #1e293b)" />
  <path d="M-26 -34l-6 -4" stroke="#fef3c7" stroke-width="4" stroke-linecap="round" />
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
