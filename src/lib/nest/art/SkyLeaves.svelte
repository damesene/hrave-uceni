<svelte:options namespace="svg" />

<script lang="ts">
  /** Sky: autumn leaves floating down and turning. Reduced motion: the same picture, still. */
  let { still = false }: { still?: boolean } = $props();
</script>

<g transform="translate(224 78) rotate(340)">
  <path
    class="leaf"
    class:move={!still}
    style:animation-delay="0.00s"
    d="M0 -7Q7 0 0 7Q-7 0 0 -7Z"
    fill="#f97316"
  />
</g>
<g transform="translate(185 74) rotate(33)">
  <path
    class="leaf"
    class:move={!still}
    style:animation-delay="4.29s"
    d="M0 -7Q7 0 0 7Q-7 0 0 -7Z"
    fill="#ef4444"
  />
</g>
<g transform="translate(260 143) rotate(31)">
  <path
    class="leaf"
    class:move={!still}
    style:animation-delay="3.58s"
    d="M0 -7Q7 0 0 7Q-7 0 0 -7Z"
    fill="#facc15"
  />
</g>
<g transform="translate(30 207) rotate(359)">
  <path
    class="leaf"
    class:move={!still}
    style:animation-delay="2.87s"
    d="M0 -7Q7 0 0 7Q-7 0 0 -7Z"
    fill="#d97706"
  />
</g>
<g transform="translate(49 178) rotate(158)">
  <path
    class="leaf"
    class:move={!still}
    style:animation-delay="2.16s"
    d="M0 -7Q7 0 0 7Q-7 0 0 -7Z"
    fill="#f97316"
  />
</g>
<g transform="translate(303 116) rotate(331)">
  <path
    class="leaf"
    class:move={!still}
    style:animation-delay="1.45s"
    d="M0 -7Q7 0 0 7Q-7 0 0 -7Z"
    fill="#ef4444"
  />
</g>
<g transform="translate(184 213) rotate(295)">
  <path
    class="leaf"
    class:move={!still}
    style:animation-delay="0.74s"
    d="M0 -7Q7 0 0 7Q-7 0 0 -7Z"
    fill="#facc15"
  />
</g>
<g transform="translate(189 188) rotate(348)">
  <path
    class="leaf"
    class:move={!still}
    style:animation-delay="0.03s"
    d="M0 -7Q7 0 0 7Q-7 0 0 -7Z"
    fill="#d97706"
  />
</g>
<g transform="translate(264 184) rotate(228)">
  <path
    class="leaf"
    class:move={!still}
    style:animation-delay="4.32s"
    d="M0 -7Q7 0 0 7Q-7 0 0 -7Z"
    fill="#f97316"
  />
</g>
<g transform="translate(243 53) rotate(145)">
  <path
    class="leaf"
    class:move={!still}
    style:animation-delay="3.61s"
    d="M0 -7Q7 0 0 7Q-7 0 0 -7Z"
    fill="#ef4444"
  />
</g>
<g transform="translate(57 105) rotate(197)">
  <path
    class="leaf"
    class:move={!still}
    style:animation-delay="2.90s"
    d="M0 -7Q7 0 0 7Q-7 0 0 -7Z"
    fill="#facc15"
  />
</g>
<g transform="translate(252 214) rotate(342)">
  <path
    class="leaf"
    class:move={!still}
    style:animation-delay="2.19s"
    d="M0 -7Q7 0 0 7Q-7 0 0 -7Z"
    fill="#d97706"
  />
</g>

<style>
  .leaf {
    transform-box: fill-box;
    transform-origin: 50% 50%;
  }
  .move {
    animation: float 5s ease-in-out infinite;
  }
  @keyframes float {
    0%,
    100% {
      transform: translate(0, 0) rotate(0);
    }
    50% {
      transform: translate(10px, 18px) rotate(160deg);
    }
  }
</style>
