<svelte:options namespace="svg" />

<script lang="ts">
  /** Sky: a rainbow over the nest, shimmering softly. Reduced motion: the same picture, still. */
  let { still = false }: { still?: boolean } = $props();
</script>

<g class:move={!still} opacity="0.8">
  <path d="M10 250A190 190 0 0 1 390 250" stroke="#ef4444" stroke-width="9" fill="none" />
  <path d="M19 250A181 181 0 0 1 381 250" stroke="#f97316" stroke-width="9" fill="none" />
  <path d="M28 250A172 172 0 0 1 372 250" stroke="#facc15" stroke-width="9" fill="none" />
  <path d="M37 250A163 163 0 0 1 363 250" stroke="#22c55e" stroke-width="9" fill="none" />
  <path d="M46 250A154 154 0 0 1 354 250" stroke="#3b82f6" stroke-width="9" fill="none" />
  <path d="M55 250A145 145 0 0 1 345 250" stroke="#a855f7" stroke-width="9" fill="none" />
</g>

<style>
  .move {
    animation: shimmer 4s ease-in-out infinite;
  }
  @keyframes shimmer {
    0%,
    100% {
      opacity: 0.8;
    }
    50% {
      opacity: 0.55;
    }
  }
</style>
