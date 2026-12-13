<svelte:options namespace="svg" />

<script lang="ts">
  /** Friend (spot friend): a grey mouse, bobbing as it sniffs. */
  let { still = false }: { still?: boolean } = $props();
</script>

<path
  d="M14 -6Q30 -6 30 -16Q30 -24 22 -22"
  fill="none"
  stroke="#f9a8d4"
  stroke-width="2.4"
  stroke-linecap="round"
/>
<g class:move={!still}>
  <ellipse cx="0" cy="-12" rx="16" ry="12" fill="#9ca3af" />
  <circle cx="-10" cy="-24" r="7" fill="#9ca3af" />
  <circle cx="-10" cy="-24" r="4" fill="#f9a8d4" />
  <circle cx="4" cy="-25" r="7" fill="#9ca3af" />
  <circle cx="4" cy="-25" r="4" fill="#f9a8d4" />
  <path d="M-12 -14Q-22 -10 -20 -6" fill="#d1d5db" />
  <circle cx="-9" cy="-14" r="2.2" style="fill: var(--icon-ink-ink, #1e293b)" />
  <circle cx="-17" cy="-9" r="2.2" fill="#ec4899" />
  <ellipse cx="2" cy="-7" rx="8" ry="5" fill="#d1d5db" />
</g>

<style>
  .move {
    animation: sniff 2.4s ease-in-out infinite;
  }
  @keyframes sniff {
    0%,
    60%,
    100% {
      transform: translateY(0);
    }
    70%,
    90% {
      transform: translateY(-2px);
    }
    80% {
      transform: translateY(0);
    }
  }
</style>
