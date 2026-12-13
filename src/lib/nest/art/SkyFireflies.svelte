<svelte:options namespace="svg" />

<script lang="ts">
  /** Sky: fireflies glowing and drifting. Reduced motion: the same picture, still. */
  let { still = false }: { still?: boolean } = $props();
</script>

<g transform="translate(292 149)">
  <g class="fly" class:move={!still} style:animation-delay="0.00s">
    <circle r="7" fill="#fde047" opacity="0.35" /><circle r="2.8" fill="#facc15" />
  </g>
</g>
<g transform="translate(180 159)">
  <g class="fly" class:move={!still} style:animation-delay="3.39s">
    <circle r="7" fill="#fde047" opacity="0.35" /><circle r="2.8" fill="#facc15" />
  </g>
</g>
<g transform="translate(319 156)">
  <g class="fly" class:move={!still} style:animation-delay="2.78s">
    <circle r="7" fill="#fde047" opacity="0.35" /><circle r="2.8" fill="#facc15" />
  </g>
</g>
<g transform="translate(205 116)">
  <g class="fly" class:move={!still} style:animation-delay="2.17s">
    <circle r="7" fill="#fde047" opacity="0.35" /><circle r="2.8" fill="#facc15" />
  </g>
</g>
<g transform="translate(147 86)">
  <g class="fly" class:move={!still} style:animation-delay="1.56s">
    <circle r="7" fill="#fde047" opacity="0.35" /><circle r="2.8" fill="#facc15" />
  </g>
</g>
<g transform="translate(377 102)">
  <g class="fly" class:move={!still} style:animation-delay="0.95s">
    <circle r="7" fill="#fde047" opacity="0.35" /><circle r="2.8" fill="#facc15" />
  </g>
</g>
<g transform="translate(61 187)">
  <g class="fly" class:move={!still} style:animation-delay="0.34s">
    <circle r="7" fill="#fde047" opacity="0.35" /><circle r="2.8" fill="#facc15" />
  </g>
</g>
<g transform="translate(173 174)">
  <g class="fly" class:move={!still} style:animation-delay="3.73s">
    <circle r="7" fill="#fde047" opacity="0.35" /><circle r="2.8" fill="#facc15" />
  </g>
</g>
<g transform="translate(273 127)">
  <g class="fly" class:move={!still} style:animation-delay="3.12s">
    <circle r="7" fill="#fde047" opacity="0.35" /><circle r="2.8" fill="#facc15" />
  </g>
</g>
<g transform="translate(249 113)">
  <g class="fly" class:move={!still} style:animation-delay="2.51s">
    <circle r="7" fill="#fde047" opacity="0.35" /><circle r="2.8" fill="#facc15" />
  </g>
</g>
<g transform="translate(331 58)">
  <g class="fly" class:move={!still} style:animation-delay="1.90s">
    <circle r="7" fill="#fde047" opacity="0.35" /><circle r="2.8" fill="#facc15" />
  </g>
</g>
<g transform="translate(80 171)">
  <g class="fly" class:move={!still} style:animation-delay="1.29s">
    <circle r="7" fill="#fde047" opacity="0.35" /><circle r="2.8" fill="#facc15" />
  </g>
</g>

<style>
  .move {
    animation: drift 4s ease-in-out infinite;
  }
  @keyframes drift {
    0%,
    100% {
      transform: translate(0, 0);
      opacity: 1;
    }
    33% {
      transform: translate(8px, -6px);
      opacity: 0.4;
    }
    66% {
      transform: translate(-6px, -10px);
      opacity: 0.9;
    }
  }
</style>
