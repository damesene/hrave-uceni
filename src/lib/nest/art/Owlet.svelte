<svelte:options namespace="svg" />

<script lang="ts">
  /** Friend (spot friend): a baby owl, fluffy and pale, bobbing. */
  let { still = false }: { still?: boolean } = $props();
</script>

<g class:move={!still}>
  <ellipse cx="0" cy="-17" rx="15" ry="17" fill="#e7cfa6" />
  <ellipse cx="0" cy="-12" rx="9" ry="10" fill="#f8ecd4" />
  <path d="M-12 -32L-9 -40L-5 -33M12 -32L9 -40L5 -33" fill="#c4873b" />
  <circle cx="-6" cy="-24" r="5.5" fill="#fff" />
  <circle cx="6" cy="-24" r="5.5" fill="#fff" />
  <circle cx="-6" cy="-24" r="2.8" style="fill: var(--icon-ink-ink, #1e293b)" />
  <circle cx="6" cy="-24" r="2.8" style="fill: var(--icon-ink-ink, #1e293b)" />
  <path d="M-2 -19L0 -14L2 -19Z" fill="#e8a435" />
  <path d="M-5 0L-5 3M5 0L5 3" stroke="#e8a435" stroke-width="2" stroke-linecap="round" />
</g>

<style>
  .move {
    animation: hop 2.6s ease-in-out infinite;
  }
  @keyframes hop {
    0%,
    70%,
    100% {
      transform: translateY(0);
    }
    80% {
      transform: translateY(-4px);
    }
  }
</style>
