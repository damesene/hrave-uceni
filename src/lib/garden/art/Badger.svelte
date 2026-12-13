<svelte:options namespace="svg" />

<script lang="ts">
  /** Visitor: a badger with its striped face, standing on (0, 0), breathing slowly (`still` leaves it off). */
  let { still = false }: { still?: boolean } = $props();
</script>

<g class="body" class:move={!still}>
  <ellipse cx="-6" cy="-14" rx="26" ry="14" fill="#6b7280" />
  <path d="M-30 -6V0M-14 -4V0M2 -4V0" stroke="#1f2937" stroke-width="5" stroke-linecap="round" />
  <path d="M14 -24Q34 -26 36 -10Q26 -4 14 -6Z" fill="#f5f5f4" />
  <path
    d="M16 -22Q28 -22 34 -12"
    stroke="#1f2937"
    stroke-width="4"
    fill="none"
    stroke-linecap="round"
  />
  <circle cx="24" cy="-16" r="2.8" fill="#f5f5f4" />
  <circle cx="24.5" cy="-16" r="1.6" style="fill: var(--icon-ink-ink, #1e293b)" />
  <circle cx="36" cy="-10" r="2.4" style="fill: var(--icon-ink-ink, #1e293b)" />
  <ellipse cx="12" cy="-24" rx="4" ry="3" fill="#1f2937" />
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
