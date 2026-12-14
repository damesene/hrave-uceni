<svelte:options namespace="svg" />

<script lang="ts">
  /**
   * the owl's big tree, whole, standing on (0, 0) at its trunk: about
   * 330 wide and 560 high. The plain nest sits in the fork at (0, -262) (the
   * owl is drawn over it by the page; `nest` false leaves it out for a home
   * got in the nest, which the world draws around her); the long branch
   * reaches right to (176, -262), where the bird feeder hangs. The crown sways a little on `.move`.
   */
  let { still = false, nest = true }: { still?: boolean; nest?: boolean } = $props();
</script>

<g class="crown" class:move={!still}>
  <circle cx="-96" cy="-360" r="84" class="leaf-3" />
  <circle cx="96" cy="-372" r="88" class="leaf-3" />
  <circle cx="-40" cy="-450" r="100" class="leaf-2" />
  <circle cx="60" cy="-460" r="92" class="leaf-2" />
  <circle cx="0" cy="-370" r="96" class="leaf-1" />
  <circle cx="-20" cy="-500" r="50" class="leaf-1" />
  <circle cx="-70" cy="-470" r="22" class="shine" />
  <circle cx="40" cy="-410" r="16" class="shine" />
  <circle cx="-110" cy="-380" r="14" class="shine" />
</g>
<!-- the trunk and its roots -->
<path d="M-34 0Q-24 -130 -36 -280H36Q22 -130 34 0Z" class="bark" />
<path d="M-56 6Q-40 -10 -30 -4M56 6Q40 -10 30 -4" class="bark-line" stroke-width="12" />
<path d="M-12 -40Q-6 -90 -16 -140M10 -170Q16 -200 8 -230" class="bark-dark" stroke-width="4" />
<ellipse cx="6" cy="-120" rx="9" ry="13" class="hollow" />
<!-- the long branch for the feeder -->
<path d="M20 -246Q100 -290 186 -262" class="bark-line" stroke-width="18" />
<path d="M120 -276Q136 -306 158 -310" class="bark-line" stroke-width="7" />
<ellipse cx="160" cy="-312" rx="16" ry="8" class="leaf-1" transform="rotate(-20 160 -312)" />
<ellipse cx="88" cy="-286" rx="14" ry="7" class="leaf-2" transform="rotate(16 88 -286)" />
<!-- a short branch to the left -->
<path d="M-24 -210Q-80 -240 -120 -236" class="bark-line" stroke-width="12" />
<ellipse cx="-124" cy="-240" rx="16" ry="8" class="leaf-1" transform="rotate(10 -124 -240)" />
{#if nest}
  <!-- the plain nest in the fork -->
  <path d="M-74 -270Q0 -212 74 -270Q60 -232 0 -228Q-60 -232 -74 -270Z" class="nest" />
  <path d="M-66 -262Q0 -238 66 -262M-56 -250Q0 -232 56 -250" class="nest-line" stroke-width="3" />
{/if}

<style>
  .crown {
    transform-box: fill-box;
    transform-origin: 50% 100%;
  }
  .move {
    animation: sway 8s ease-in-out infinite;
  }
  @keyframes sway {
    0%,
    100% {
      transform: rotate(0deg);
    }
    50% {
      transform: rotate(0.7deg);
    }
  }
  .leaf-1 {
    fill: #4d9a3a;
  }
  .leaf-2 {
    fill: #3f8a34;
  }
  .leaf-3 {
    fill: #2f7d3a;
  }
  .shine {
    fill: #86c06a;
    opacity: 0.6;
  }
  .bark {
    fill: #8b5a2b;
  }
  .bark-line {
    stroke: #8b5a2b;
    fill: none;
    stroke-linecap: round;
  }
  .bark-dark {
    stroke: #6b4423;
    fill: none;
    stroke-linecap: round;
  }
  .hollow {
    fill: #3f2611;
  }
  .nest {
    fill: #a16207;
  }
  .nest-line {
    stroke: #78350f;
    fill: none;
  }
</style>
