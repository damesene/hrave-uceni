<svelte:options namespace="svg" />

<script lang="ts">
  /**
   * The bird feeder hanging on two ropes from the tree's branch at y = 0,
   * about 110 wide and 150 high below it: a red roof and the tray with the
   * food poured in (seeds, berries, or a suet ball hanging under the roof).
   * Birds only (owner): the page draws the bird that came on the tray's edge.
   * Swings a little on `.move`.
   */
  let { food = null, still = false }: { food?: string | null; still?: boolean } = $props();
  const COLOURS: Record<string, string[]> = {
    seeds: ['#1f2937', '#f5f5f4', '#1f2937', '#f5f5f4', '#1f2937'],
    berries: ['#4338ca', '#6d28d9', '#4338ca', '#6d28d9'],
  };
  const dots = $derived(food && food !== 'suet' ? (COLOURS[food] ?? []) : []);
</script>

<g class="swing" class:move={!still}>
  <path d="M-30 0L-40 62M30 0L40 62" stroke="#a8a29e" stroke-width="2.5" />
  <path d="M-58 66L0 36L58 66Z" fill="#b91c1c" />
  <path d="M-58 66H58" stroke="#7f1d1d" stroke-width="5" stroke-linecap="round" />
  <path d="M-40 66V112M40 66V112" stroke="#8b5a2b" stroke-width="5" />
  {#each dots as colour, i (i)}
    <circle cx={-26 + (52 / Math.max(1, dots.length - 1)) * i} cy="106" r="5.5" fill={colour} />
  {/each}
  <rect x="-50" y="110" width="100" height="12" rx="4" fill="#a16207" />
  <path d="M-50 116H50" stroke="#78350f" stroke-width="2" />
  {#if food === 'suet'}
    <path d="M0 50V74" stroke="#a8a29e" stroke-width="2" />
    <circle cx="0" cy="86" r="13" fill="#fef3c7" />
    <path
      d="M-12 82Q0 76 12 82M-12 90Q0 96 12 90M-6 74V98M6 74V98"
      stroke="#16a34a"
      stroke-width="2"
      fill="none"
    />
    <circle cx="-4" cy="84" r="1.8" fill="#78350f" /><circle
      cx="5"
      cy="88"
      r="1.8"
      fill="#78350f"
    />
  {/if}
</g>

<style>
  .swing {
    transform-box: view-box;
    transform-origin: 0 0;
  }
  .move {
    animation: swing 5s ease-in-out infinite;
  }
  @keyframes swing {
    0%,
    100% {
      transform: rotate(0deg);
    }
    50% {
      transform: rotate(1.5deg);
    }
  }
</style>
