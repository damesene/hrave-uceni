<svelte:options namespace="svg" />

<script lang="ts">
  /** Visitor: a squirrel holding an acorn, standing on (0, 0), breathing slowly (`still` leaves it off). */
  let { still = false }: { still?: boolean } = $props();
</script>

<g class="body" class:move={!still}>
  <path d="M-10 -8Q-40 -10 -34 -44Q-30 -66 -12 -58Q-24 -44 -14 -30Q-6 -20 -10 -8Z" fill="#c2410c" />
  <path
    d="M-16 -44Q-22 -52 -16 -56"
    stroke="#fdba74"
    stroke-width="3"
    fill="none"
    stroke-linecap="round"
  />
  <ellipse cx="4" cy="-16" rx="14" ry="16" fill="#ea580c" />
  <ellipse cx="7" cy="-12" rx="7" ry="10" fill="#fed7aa" />
  <circle cx="12" cy="-38" r="11" fill="#ea580c" />
  <path d="M6 -46L4 -58L12 -48Z" fill="#c2410c" />
  <path d="M14 -47L18 -58L20 -46Z" fill="#c2410c" />
  <circle cx="16" cy="-40" r="2.2" style="fill: var(--icon-ink-ink, #1e293b)" />
  <circle cx="22.5" cy="-35" r="1.6" style="fill: var(--icon-ink-ink, #1e293b)" />
  <ellipse cx="14" cy="-22" rx="5" ry="6" fill="#a16207" />
  <path d="M9 -27H19" stroke="#78350f" stroke-width="3" stroke-linecap="round" />
  <ellipse cx="-2" cy="-1" rx="7" ry="3" fill="#c2410c" />
  <ellipse cx="12" cy="-1" rx="7" ry="3" fill="#c2410c" />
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
