<svelte:options namespace="svg" />

<script lang="ts">
  /** Decoration (spot floor-corner): a toadstool lamp, glowing. */
  let { still = false }: { still?: boolean } = $props();
</script>

<circle cx="0" cy="-30" r="30" fill="#fde68a" opacity="0.35" class:move={!still} />
<path d="M-7 0Q-9 -16 -6 -26H6Q9 -16 7 0Z" fill="#fef3c7" />
<path d="M-24 -26Q-24 -52 0 -52Q24 -52 24 -26Z" fill="#ef4444" />
<circle cx="-11" cy="-38" r="4" fill="#fff" />
<circle cx="6" cy="-44" r="3.4" fill="#fff" />
<circle cx="12" cy="-32" r="3" fill="#fff" />
<path d="M-22 -26H22" stroke="#fde68a" stroke-width="3" stroke-linecap="round" />

<style>
  .move {
    transform-box: fill-box;
    transform-origin: 50% 50%;
    animation: glow 3s ease-in-out infinite;
  }
  @keyframes glow {
    0%,
    100% {
      transform: scale(1);
    }
    50% {
      transform: scale(0.85);
    }
  }
</style>
