<svelte:options namespace="svg" />

<script lang="ts">
  /**
   * A weed standing in the soil on (0, 0), about 56 × 50: a scruffy,
   * untidy tuft of jagged blades, some green, some dry and brown, bent every
   * way, with burrs and a clump of turned-up earth at its foot. No blossom
   * and no face, so it reads as "weed" and never as a flower to keep.
   * Wiggles on `.move`.
   */
  let { still = false }: { still?: boolean } = $props();
</script>

<g class="tuft" class:move={!still}>
  <!-- dry brown blades at the back -->
  <path d="M-22 0L-30 -30L-16 -6ZM18 0L32 -26L22 -2ZM-4 0L-12 -44L2 -6Z" fill="#a16207" />
  <path d="M-26 -22L-34 -30L-24 -26ZM28 -20L36 -24L30 -16Z" fill="#854d0e" />
  <!-- jagged green blades, bent this way and that -->
  <path
    d="M-24 0L-20 -20L-26 -34L-14 -16L-10 -40L-4 -14L2 -48L6 -16L14 -38L14 -12L26 -34L22 0Z"
    fill="#4d7c0f"
  />
  <path d="M-16 0L-8 -28L-6 -8L4 -34L6 -6L16 -22L12 0Z" fill="#65a30d" />
  <path d="M-10 0L-18 -18L-4 -4ZM6 0L20 -12L10 0Z" fill="#3f6212" />
  <!-- burrs -->
  <circle cx="-13" cy="-30" r="3.4" fill="#78350f" />
  <circle cx="9" cy="-36" r="3" fill="#78350f" />
  <circle cx="20" cy="-22" r="2.6" fill="#92400e" />
  <path
    d="M-13 -34.5v-2M-16.5 -30h-2M9 -40v-2M12 -36h2"
    stroke="#78350f"
    stroke-width="1.4"
    stroke-linecap="round"
  />
  <!-- the clump of earth it stands in -->
  <path d="M-28 2Q-24 -6 -12 -4Q0 -8 12 -4Q24 -6 28 2Z" fill="#5b3416" />
  <circle cx="-20" cy="-2" r="2" fill="#7c4a24" />
  <circle cx="16" cy="-3" r="1.8" fill="#7c4a24" />
</g>

<style>
  .tuft {
    transform-box: fill-box;
    transform-origin: 50% 100%;
  }
  .move {
    animation: tuft-wiggle 3.2s ease-in-out infinite;
  }
  @keyframes tuft-wiggle {
    0%,
    100% {
      transform: rotate(0deg) scaleY(1);
    }
    30% {
      transform: rotate(-3deg) scaleY(1.02);
    }
    70% {
      transform: rotate(3deg) scaleY(0.99);
    }
  }
</style>
