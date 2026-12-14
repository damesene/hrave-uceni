<script lang="ts">
  import {
    FOOD_ART,
    OWL_ART,
    previewBox,
    SCENE_ART,
    SCENE_SKY,
    TRICK_EMOJI,
  } from '#lib/nest/art.js';
  import { isSkyItem } from '#lib/sky/behaviours.js';
  import SkyEffect from '#lib/sky/SkyEffect.svelte';
  import { getItem } from '#lib/nest/catalogue.js';
  import { hueFilter } from '#lib/nest/colors.js';
  import Backdrop from './Backdrop.svelte';
  import HueFilters from './HueFilters.svelte';

  /**
   * An item's picture on its shop card: its own drawing, still (no animation
   * on a card), around its anchor; a home or a sky on the scene's backdrop; a
   * trick as an emoji. `hue`: in one of its other colours (colors.ts).
   * Decorative: the card names the item.
   */
  let { id, hue = 0 }: { id: string; hue?: number } = $props();
  const uid = $props.id();

  const item = $derived(getItem(id));
  const owl = $derived(OWL_ART[id]);
  const Scene = $derived(SCENE_ART[id]);
  const Food = $derived(FOOD_ART[id]);
</script>

{#if item?.category === 'tricks'}
  <span class="emoji" aria-hidden="true">{TRICK_EMOJI[item.trick]}</span>
{:else if item}
  <svg
    viewBox={previewBox(id)}
    aria-hidden="true"
    focusable="false"
    data-picture={id}
    data-hue={hue || undefined}
  >
    {#if hue}<HueFilters {uid} />{/if}
    {#if item.category === 'home'}
      <Backdrop />
      <g filter={hueFilter(uid, hue)}>
        <Scene part="back" />
        <Scene part="front" />
      </g>
    {:else if item.category === 'sky' && isSkyItem(id)}
      <Backdrop />
      <SkyEffect effect={id} box={SCENE_SKY} still />
    {:else if owl}
      <g filter={hueFilter(uid, hue)}><owl.prop {...owl.args} /></g>
    {:else if Food}
      <Food />
    {:else if Scene}
      <g filter={hueFilter(uid, hue)}><Scene still /></g>
    {/if}
  </svg>
{/if}

<style>
  svg {
    display: block;
    width: 100%;
    height: 100%;
    overflow: visible;
  }
  .emoji {
    display: grid;
    place-items: center;
    width: 100%;
    height: 100%;
    font-size: 2.6rem;
    line-height: 1;
  }
</style>
