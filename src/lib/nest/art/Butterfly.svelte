<svelte:options namespace="svg" />

<script lang="ts">
  /** Friend (spot friend): a butterfly over a flower, opening and closing its wings. */
  let { still = false }: { still?: boolean } = $props();
</script>

<path d="M0 0V-18" stroke="#16a34a" stroke-width="2.4" />
{#each [0, 72, 144, 216, 288] as a (a)}
  <ellipse cx="0" cy="-23" rx="3" ry="5" fill="#f9a8d4" transform="rotate({a} 0 -18)" />
{/each}
<circle cx="0" cy="-18" r="3" fill="#facc15" />
<g transform="translate(0 -44)">
  <g class="wings" class:move={!still}>
    <ellipse cx="-10" cy="-5" rx="10" ry="8" fill="#a855f7" />
    <ellipse cx="10" cy="-5" rx="10" ry="8" fill="#a855f7" />
    <ellipse cx="-8" cy="6" rx="7" ry="6" fill="#f472b6" />
    <ellipse cx="8" cy="6" rx="7" ry="6" fill="#f472b6" />
    <circle cx="-11" cy="-6" r="3" fill="#fde68a" />
    <circle cx="11" cy="-6" r="3" fill="#fde68a" />
  </g>
  <rect x="-2" y="-10" width="4" height="20" rx="2" style="fill: var(--icon-ink-ink, #1e293b)" />
  <path d="M-1 -10L-5 -17M1 -10L5 -17" stroke="#1e293b" stroke-width="1.4" stroke-linecap="round" />
</g>

<style>
  .wings {
    transform-box: fill-box;
    transform-origin: 50% 50%;
  }
  .move {
    animation: flap 0.9s ease-in-out infinite;
  }
  @keyframes flap {
    0%,
    100% {
      transform: scaleX(1);
    }
    50% {
      transform: scaleX(0.35);
    }
  }
</style>
