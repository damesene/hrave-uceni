<svelte:options namespace="svg" />

<script lang="ts">
  /**
   * A weed around the ground's middle (0, 0): a cheeky dandelion with jagged
   * leaves, wiggling on `.move` (`still` leaves it off). Never sad or scary.
   */
  let { still = false }: { still?: boolean } = $props();
</script>

<g class="weed" class:move={!still}>
  <path d="M0 0L-6 -6L-14 -4L-10 -10L-20 -12L-12 -16L-18 -24L-8 -20L-4 -28L0 -18Z" fill="#65a30d" />
  <path d="M0 0L6 -7L15 -5L11 -11L21 -14L12 -17L17 -26L7 -20L3 -27L0 -18Z" fill="#4d7c0f" />
  <path d="M0 -10V-34" stroke="#4d7c0f" stroke-width="2.6" stroke-linecap="round" />
  {#each [0, 40, 80, 120, 160, 200, 240, 280, 320] as a (a)}
    <ellipse cx="0" cy="-42" rx="2.4" ry="5.5" fill="#facc15" transform="rotate({a} 0 -37)" />
  {/each}
  <circle cx="0" cy="-37" r="3.4" fill="#eab308" />
  <circle cx="-2" cy="-38" r="0.9" style="fill: var(--icon-ink-ink, #1e293b)" />
  <circle cx="2" cy="-38" r="0.9" style="fill: var(--icon-ink-ink, #1e293b)" />
</g>

<style>
  .weed {
    transform-box: fill-box;
    transform-origin: 50% 100%;
  }
  .move {
    animation: wiggle 2.4s ease-in-out infinite;
  }
  @keyframes wiggle {
    0%,
    100% {
      transform: rotate(0);
    }
    25% {
      transform: rotate(-4deg);
    }
    75% {
      transform: rotate(4deg);
    }
  }
</style>
