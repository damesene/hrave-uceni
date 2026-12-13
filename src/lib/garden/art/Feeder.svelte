<svelte:options namespace="svg" />

<script lang="ts">
  /**
   * The feeder on its post, standing on (0, 0), about 90 wide and 120 high:
   * a roof, a tray and the food in it (none, or the food's colours). Still.
   */
  let { food = null }: { food?: string | null } = $props();

  /** Each food as a few dots in its colours. */
  const FOOD_DOTS: Record<string, string[]> = {
    acorns: ['#a16207', '#78350f', '#a16207'],
    seeds: ['#1f2937', '#f5f5f4', '#1f2937', '#f5f5f4'],
    apple: ['#dc2626'],
    berries: ['#4338ca', '#6d28d9', '#4338ca', '#6d28d9'],
    carrot: ['#ea580c', '#f97316'],
    hay: ['#ca8a04', '#eab308', '#ca8a04'],
    honey: ['#f59e0b'],
  };
  const dots = $derived(food ? (FOOD_DOTS[food] ?? []) : []);
</script>

<rect x="-5" y="-62" width="10" height="62" fill="#8b5a2b" />
<path d="M-30 0H30" stroke="#65a30d" stroke-width="5" stroke-linecap="round" />
<rect x="-40" y="-70" width="80" height="10" rx="3" fill="#a16207" />
<path d="M-34 -70V-98M34 -70V-98" stroke="#8b5a2b" stroke-width="5" />
<path d="M-48 -96L0 -122L48 -96Z" fill="#b91c1c" />
<path d="M-48 -96H48" stroke="#7f1d1d" stroke-width="4" stroke-linecap="round" />
{#each dots as colour, i (i)}
  {#if dots.length === 1}
    <circle cx="0" cy="-78" r="9" fill={colour} />
    <path d="M0 -87l3 -5" stroke="#3f6212" stroke-width="2" />
  {:else}
    <circle cx={-18 + (36 / (dots.length - 1)) * i} cy="-75" r="5.5" fill={colour} />
  {/if}
{/each}
