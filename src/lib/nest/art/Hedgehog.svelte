<svelte:options namespace="svg" />

<script lang="ts">
  /** Friend (spot friend): a hedgehog, breathing slowly. */
  let { still = false }: { still?: boolean } = $props();
</script>

<g class="body" class:move={!still}>
  <path
    d="M-24 0L-26 -8L-20 -12L-22 -20L-13 -20L-12 -28L-4 -24L0 -32L6 -24L13 -28L14 -19L22 -18L20 -8L14 0Z"
    fill="#78350f"
  />
  <path d="M8 0Q8 -16 20 -14Q30 -12 32 -2Q24 2 8 0Z" fill="#fcd9a8" />
  <circle cx="32" cy="-3" r="2.6" style="fill: var(--icon-ink-ink, #1e293b)" />
  <circle cx="21" cy="-9" r="2" style="fill: var(--icon-ink-ink, #1e293b)" />
  <ellipse cx="15" cy="-4" rx="3" ry="1.8" fill="#f9a8d4" />
</g>

<style>
  .body {
    transform-box: fill-box;
    transform-origin: 50% 100%;
  }
  .move {
    animation: breathe 3s ease-in-out infinite;
  }
  @keyframes breathe {
    0%,
    100% {
      transform: scale(1);
    }
    50% {
      transform: scale(1.04, 0.97);
    }
  }
</style>
