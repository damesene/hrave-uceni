<svelte:options namespace="svg" />

<script lang="ts">
  /** Sky: stars twinkling over the nest. Reduced motion: the same picture, still. */
  let { still = false }: { still?: boolean } = $props();
</script>

<path
  class="star"
  class:move={!still}
  style:animation-delay="0.00s"
  d="M0 -7L2 -2L7 -2L3 1L5 6L0 3L-5 6L-3 1L-7 -2L-2 -2Z"
  transform="translate(185 72) scale(0.70)"
  fill="#facc15"
/>
<path
  class="star"
  class:move={!still}
  style:animation-delay="2.03s"
  d="M0 -7L2 -2L7 -2L3 1L5 6L0 3L-5 6L-3 1L-7 -2L-2 -2Z"
  transform="translate(222 200) scale(0.95)"
  fill="#facc15"
/>
<path
  class="star"
  class:move={!still}
  style:animation-delay="1.66s"
  d="M0 -7L2 -2L7 -2L3 1L5 6L0 3L-5 6L-3 1L-7 -2L-2 -2Z"
  transform="translate(44 52) scale(1.20)"
  fill="#facc15"
/>
<path
  class="star"
  class:move={!still}
  style:animation-delay="1.29s"
  d="M0 -7L2 -2L7 -2L3 1L5 6L0 3L-5 6L-3 1L-7 -2L-2 -2Z"
  transform="translate(294 58) scale(0.70)"
  fill="#facc15"
/>
<path
  class="star"
  class:move={!still}
  style:animation-delay="0.92s"
  d="M0 -7L2 -2L7 -2L3 1L5 6L0 3L-5 6L-3 1L-7 -2L-2 -2Z"
  transform="translate(207 183) scale(0.95)"
  fill="#facc15"
/>
<path
  class="star"
  class:move={!still}
  style:animation-delay="0.55s"
  d="M0 -7L2 -2L7 -2L3 1L5 6L0 3L-5 6L-3 1L-7 -2L-2 -2Z"
  transform="translate(49 163) scale(1.20)"
  fill="#facc15"
/>
<path
  class="star"
  class:move={!still}
  style:animation-delay="0.18s"
  d="M0 -7L2 -2L7 -2L3 1L5 6L0 3L-5 6L-3 1L-7 -2L-2 -2Z"
  transform="translate(129 43) scale(0.70)"
  fill="#facc15"
/>
<path
  class="star"
  class:move={!still}
  style:animation-delay="2.21s"
  d="M0 -7L2 -2L7 -2L3 1L5 6L0 3L-5 6L-3 1L-7 -2L-2 -2Z"
  transform="translate(64 145) scale(0.95)"
  fill="#facc15"
/>
<path
  class="star"
  class:move={!still}
  style:animation-delay="1.84s"
  d="M0 -7L2 -2L7 -2L3 1L5 6L0 3L-5 6L-3 1L-7 -2L-2 -2Z"
  transform="translate(234 51) scale(1.20)"
  fill="#facc15"
/>
<path
  class="star"
  class:move={!still}
  style:animation-delay="1.47s"
  d="M0 -7L2 -2L7 -2L3 1L5 6L0 3L-5 6L-3 1L-7 -2L-2 -2Z"
  transform="translate(143 57) scale(0.70)"
  fill="#facc15"
/>
<path
  class="star"
  class:move={!still}
  style:animation-delay="1.10s"
  d="M0 -7L2 -2L7 -2L3 1L5 6L0 3L-5 6L-3 1L-7 -2L-2 -2Z"
  transform="translate(302 142) scale(0.95)"
  fill="#facc15"
/>
<path
  class="star"
  class:move={!still}
  style:animation-delay="0.73s"
  d="M0 -7L2 -2L7 -2L3 1L5 6L0 3L-5 6L-3 1L-7 -2L-2 -2Z"
  transform="translate(50 178) scale(1.20)"
  fill="#facc15"
/>
<path
  class="star"
  class:move={!still}
  style:animation-delay="0.36s"
  d="M0 -7L2 -2L7 -2L3 1L5 6L0 3L-5 6L-3 1L-7 -2L-2 -2Z"
  transform="translate(83 91) scale(0.70)"
  fill="#facc15"
/>
<path
  class="star"
  class:move={!still}
  style:animation-delay="2.39s"
  d="M0 -7L2 -2L7 -2L3 1L5 6L0 3L-5 6L-3 1L-7 -2L-2 -2Z"
  transform="translate(342 194) scale(0.95)"
  fill="#facc15"
/>

<style>
  .star {
    transform-box: fill-box;
    transform-origin: 50% 50%;
  }
  .move {
    animation: twinkle 2.4s ease-in-out infinite;
  }
  @keyframes twinkle {
    0%,
    100% {
      opacity: 1;
    }
    50% {
      opacity: 0.3;
    }
  }
</style>
