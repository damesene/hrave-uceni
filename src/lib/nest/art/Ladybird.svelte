<svelte:options namespace="svg" />

<script lang="ts">
  /** Friend (spot friend): a ladybird on a leaf, crawling a little to and fro. */
  let { still = false }: { still?: boolean } = $props();
</script>

<path d="M-26 0Q-6 -22 24 -6Q8 6 -26 0Z" fill="#4ade80" />
<path d="M-22 -1Q0 -8 20 -6" stroke="#16a34a" stroke-width="2" fill="none" />
<g class:move={!still}>
  <circle cx="-9" cy="-12" r="4.5" style="fill: var(--icon-ink-ink, #1e293b)" />
  <ellipse cx="0" cy="-12" rx="9" ry="7.5" fill="#ef4444" />
  <path d="M0 -19.5V-4.5" stroke="#1e293b" stroke-width="1.4" />
  <circle cx="-3.5" cy="-14" r="1.6" fill="#1e293b" />
  <circle cx="4" cy="-9.5" r="1.6" fill="#1e293b" />
  <circle cx="3.5" cy="-15.5" r="1.2" fill="#1e293b" />
</g>

<style>
  .move {
    animation: crawl 5s ease-in-out infinite;
  }
  @keyframes crawl {
    0%,
    100% {
      transform: translateX(0);
    }
    50% {
      transform: translateX(7px);
    }
  }
</style>
