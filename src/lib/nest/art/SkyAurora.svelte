<svelte:options namespace="svg" />

<script lang="ts">
  /** Sky: northern lights waving. Reduced motion: the same picture, still. */
  let { still = false }: { still?: boolean } = $props();
</script>

<g class="band" class:move={!still}>
  <path
    d="M-10 60Q60 20 130 70T270 60T410 50V110Q340 90 270 120T130 120T-10 110Z"
    fill="#34d399"
    opacity="0.45"
  />
</g>
<g class="band two" class:move={!still}>
  <path
    d="M-10 100Q80 60 160 110T330 90T410 100V140Q330 120 250 150T80 140T-10 150Z"
    fill="#22d3ee"
    opacity="0.35"
  />
</g>
<g class="band three" class:move={!still}>
  <path d="M-10 40Q90 10 180 40T410 30V60Q300 50 200 70T-10 70Z" fill="#c084fc" opacity="0.35" />
</g>

<style>
  .move {
    animation: wave 7s ease-in-out infinite;
  }
  .two.move {
    animation-duration: 9s;
  }
  .three.move {
    animation-duration: 11s;
  }
  @keyframes wave {
    0%,
    100% {
      transform: translateX(0) skewX(0);
    }
    50% {
      transform: translateX(-12px) skewX(6deg);
    }
  }
</style>
