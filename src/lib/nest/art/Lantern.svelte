<svelte:options namespace="svg" />

<script lang="ts">
  /** Decoration (spot hang-left): a lantern on a string, its light flickering softly. */
  let { still = false }: { still?: boolean } = $props();
</script>

<path d="M0 0V50" stroke="#78350f" stroke-width="2" />
<circle cx="0" cy="74" r="26" fill="#fde68a" opacity="0.35" class:move={!still} />
<path d="M-10 50H10L14 58H-14Z" style="fill: var(--icon-ink-slate, #334155)" />
<rect x="-12" y="58" width="24" height="30" rx="4" fill="#fbbf24" />
<path d="M-4 66Q0 60 4 66Q6 74 0 78Q-6 74 -4 66Z" fill="#f97316" />
<path d="M-12 58V88M12 58V88" style="stroke: var(--icon-ink-slate, #334155)" stroke-width="3" />
<path d="M-14 88H14L10 94H-10Z" style="fill: var(--icon-ink-slate, #334155)" />

<style>
  .move {
    transform-box: fill-box;
    transform-origin: 50% 50%;
    animation: glow 2.2s ease-in-out infinite;
  }
  @keyframes glow {
    0%,
    100% {
      transform: scale(1);
    }
    50% {
      transform: scale(0.85);
    }
  }
</style>
