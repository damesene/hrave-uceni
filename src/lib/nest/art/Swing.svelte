<svelte:options namespace="svg" />

<script lang="ts">
  /** Decoration (spot hang-right): a wooden swing, swaying a little. */
  let { still = false }: { still?: boolean } = $props();
</script>

<g class="swing" class:move={!still}>
  <path d="M-20 0V150M20 0V150" stroke="#a16207" stroke-width="2.5" />
  <rect x="-28" y="148" width="56" height="9" rx="3" fill="#b45309" />
  <path d="M-24 152H24" stroke="#d97706" stroke-width="2" />
</g>

<style>
  .swing {
    transform-box: view-box;
    transform-origin: 0 0;
  }
  .move {
    animation: sway 4s ease-in-out infinite;
  }
  @keyframes sway {
    0%,
    100% {
      transform: rotate(0);
    }
    25% {
      transform: rotate(3deg);
    }
    75% {
      transform: rotate(-3deg);
    }
  }
</style>
