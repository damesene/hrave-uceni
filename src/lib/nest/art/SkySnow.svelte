<svelte:options namespace="svg" />

<script lang="ts">
  /**
   * Sky: snowflakes drifting down, white with a faint cool rim so they read on
   * a light sky too. `flake` sizes them (the world draws them a little
   * larger). Reduced motion: the same picture, still.
   */
  let { still = false, flake = 1 }: { still?: boolean; flake?: number } = $props();
</script>

<g transform="translate(308 45)">
  <circle
    class="flake"
    class:move={!still}
    style:animation-delay="0.00s"
    r={3 * flake}
    fill="#fff"
    stroke="#60a5fa"
    stroke-opacity="0.75"
    stroke-width="1.4"
  />
</g>
<g transform="translate(305 179)">
  <circle
    class="flake"
    class:move={!still}
    style:animation-delay="5.17s"
    r={4 * flake}
    fill="#fff"
    stroke="#60a5fa"
    stroke-opacity="0.75"
    stroke-width="1.4"
  />
</g>
<g transform="translate(213 42)">
  <circle
    class="flake"
    class:move={!still}
    style:animation-delay="4.34s"
    r={5 * flake}
    fill="#fff"
    stroke="#60a5fa"
    stroke-opacity="0.75"
    stroke-width="1.4"
  />
</g>
<g transform="translate(123 41)">
  <circle
    class="flake"
    class:move={!still}
    style:animation-delay="3.51s"
    r={3 * flake}
    fill="#fff"
    stroke="#60a5fa"
    stroke-opacity="0.75"
    stroke-width="1.4"
  />
</g>
<g transform="translate(295 64)">
  <circle
    class="flake"
    class:move={!still}
    style:animation-delay="2.68s"
    r={4 * flake}
    fill="#fff"
    stroke="#60a5fa"
    stroke-opacity="0.75"
    stroke-width="1.4"
  />
</g>
<g transform="translate(158 137)">
  <circle
    class="flake"
    class:move={!still}
    style:animation-delay="1.85s"
    r={5 * flake}
    fill="#fff"
    stroke="#60a5fa"
    stroke-opacity="0.75"
    stroke-width="1.4"
  />
</g>
<g transform="translate(83 168)">
  <circle
    class="flake"
    class:move={!still}
    style:animation-delay="1.02s"
    r={3 * flake}
    fill="#fff"
    stroke="#60a5fa"
    stroke-opacity="0.75"
    stroke-width="1.4"
  />
</g>
<g transform="translate(70 176)">
  <circle
    class="flake"
    class:move={!still}
    style:animation-delay="0.19s"
    r={4 * flake}
    fill="#fff"
    stroke="#60a5fa"
    stroke-opacity="0.75"
    stroke-width="1.4"
  />
</g>
<g transform="translate(167 173)">
  <circle
    class="flake"
    class:move={!still}
    style:animation-delay="5.36s"
    r={5 * flake}
    fill="#fff"
    stroke="#60a5fa"
    stroke-opacity="0.75"
    stroke-width="1.4"
  />
</g>
<g transform="translate(359 76)">
  <circle
    class="flake"
    class:move={!still}
    style:animation-delay="4.53s"
    r={3 * flake}
    fill="#fff"
    stroke="#60a5fa"
    stroke-opacity="0.75"
    stroke-width="1.4"
  />
</g>
<g transform="translate(62 178)">
  <circle
    class="flake"
    class:move={!still}
    style:animation-delay="3.70s"
    r={4 * flake}
    fill="#fff"
    stroke="#60a5fa"
    stroke-opacity="0.75"
    stroke-width="1.4"
  />
</g>
<g transform="translate(302 193)">
  <circle
    class="flake"
    class:move={!still}
    style:animation-delay="2.87s"
    r={5 * flake}
    fill="#fff"
    stroke="#60a5fa"
    stroke-opacity="0.75"
    stroke-width="1.4"
  />
</g>
<g transform="translate(106 125)">
  <circle
    class="flake"
    class:move={!still}
    style:animation-delay="2.04s"
    r={3 * flake}
    fill="#fff"
    stroke="#60a5fa"
    stroke-opacity="0.75"
    stroke-width="1.4"
  />
</g>
<g transform="translate(59 170)">
  <circle
    class="flake"
    class:move={!still}
    style:animation-delay="1.21s"
    r={4 * flake}
    fill="#fff"
    stroke="#60a5fa"
    stroke-opacity="0.75"
    stroke-width="1.4"
  />
</g>
<g transform="translate(374 46)">
  <circle
    class="flake"
    class:move={!still}
    style:animation-delay="0.38s"
    r={5 * flake}
    fill="#fff"
    stroke="#60a5fa"
    stroke-opacity="0.75"
    stroke-width="1.4"
  />
</g>
<g transform="translate(298 45)">
  <circle
    class="flake"
    class:move={!still}
    style:animation-delay="5.55s"
    r={3 * flake}
    fill="#fff"
    stroke="#60a5fa"
    stroke-opacity="0.75"
    stroke-width="1.4"
  />
</g>
<g transform="translate(326 82)">
  <circle
    class="flake"
    class:move={!still}
    style:animation-delay="4.72s"
    r={4 * flake}
    fill="#fff"
    stroke="#60a5fa"
    stroke-opacity="0.75"
    stroke-width="1.4"
  />
</g>
<g transform="translate(264 204)">
  <circle
    class="flake"
    class:move={!still}
    style:animation-delay="3.89s"
    r={5 * flake}
    fill="#fff"
    stroke="#60a5fa"
    stroke-opacity="0.75"
    stroke-width="1.4"
  />
</g>

<style>
  .move {
    animation: fall 6s ease-in-out infinite;
  }
  @keyframes fall {
    0%,
    100% {
      transform: translate(0, 0);
    }
    25% {
      transform: translate(5px, 10px);
    }
    50% {
      transform: translate(0, 20px);
    }
    75% {
      transform: translate(-5px, 10px);
    }
  }
</style>
