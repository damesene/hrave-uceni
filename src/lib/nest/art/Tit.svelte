<svelte:options namespace="svg" />

<script lang="ts">
  /**
   * Animal: a great tit (sýkorka koňadra) perched on (0, 0), about 40 × 40:
   * a yellow belly with the black stripe, a black cap, white cheeks and a
   * blue-green back. Bobs on `.move` (`still` leaves it off).
   */
  let { still = false }: { still?: boolean } = $props();
</script>

<g class="tit" class:move={!still}>
  <path d="M-16 -14L-30 -8L-16 -6Z" fill="#475569" />
  <ellipse cx="-4" cy="-14" rx="15" ry="12" fill="#65a30d" />
  <ellipse cx="0" cy="-11" rx="11" ry="10" fill="#facc15" />
  <path
    d="M2 -20V-3"
    style="stroke: var(--icon-ink-ink, #1e293b)"
    stroke-width="4"
    stroke-linecap="round"
  />
  <path d="M-12 -14Q-6 -8 -2 -16" fill="#60a5fa" />
  <circle cx="6" cy="-27" r="9" style="fill: var(--icon-ink-ink, #1e293b)" />
  <ellipse cx="8" cy="-25" rx="5" ry="4" fill="#f8fafc" />
  <circle cx="9" cy="-28" r="1.6" fill="#f8fafc" />
  <path d="M14 -27L19 -26L14 -24Z" fill="#334155" />
  <path d="M-4 -2V2M2 -2V2" stroke="#475569" stroke-width="2" stroke-linecap="round" />
</g>

<style>
  .tit {
    transform-box: fill-box;
    transform-origin: 50% 100%;
  }
  .move {
    animation: bob 3.4s ease-in-out infinite;
  }
  @keyframes bob {
    0%,
    100% {
      transform: rotate(0deg);
    }
    40% {
      transform: rotate(-8deg);
    }
    50% {
      transform: rotate(4deg);
    }
  }
</style>
