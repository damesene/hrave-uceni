<svelte:options namespace="svg" />

<script lang="ts">
  /** Friend (spot friend): a snail, its eye stalks swaying. */
  let { still = false }: { still?: boolean } = $props();
</script>

<path d="M-22 0Q-24 -8 -12 -8H16Q26 -8 26 -16Q30 -4 22 0Z" fill="#fcd34d" />
<g class:move={!still}>
  <path
    d="M18 -14L16 -28M22 -14L26 -27"
    stroke="#d97706"
    stroke-width="2.4"
    stroke-linecap="round"
  />
  <circle cx="16" cy="-29" r="2.6" style="fill: var(--icon-ink-ink, #1e293b)" />
  <circle cx="26.5" cy="-28" r="2.6" style="fill: var(--icon-ink-ink, #1e293b)" />
</g>
<circle cx="-4" cy="-18" r="14" fill="#b45309" />
<path
  d="M-4 -18m-2 0a2 2 0 1 1 4 0a5 5 0 1 1-10 0a8 8 0 1 1 16 0a11 11 0 1 1-22 0"
  fill="none"
  stroke="#fde68a"
  stroke-width="2.4"
  stroke-linecap="round"
/>

<style>
  .move {
    transform-box: fill-box;
    transform-origin: 50% 100%;
    animation: feel 3s ease-in-out infinite;
  }
  @keyframes feel {
    0%,
    100% {
      transform: rotate(0);
    }
    50% {
      transform: rotate(10deg);
    }
  }
</style>
