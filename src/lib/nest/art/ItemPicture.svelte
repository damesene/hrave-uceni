<script lang="ts">
  import { FOOD_ART, OWL_ART, previewBox, SCENE_ART, TRICK_EMOJI } from '#lib/nest/art.js';
  import { getItem } from '#lib/nest/catalogue.js';
  import Backdrop from './Backdrop.svelte';

  /**
   * An item's picture on its shop card: its own drawing, still (no animation
   * on a card), around its anchor; a home or a sky on the scene's backdrop; a
   * trick as an emoji. Decorative: the card names the item.
   */
  let { id }: { id: string } = $props();

  const item = $derived(getItem(id));
  const owl = $derived(OWL_ART[id]);
  const Scene = $derived(SCENE_ART[id]);
  const Food = $derived(FOOD_ART[id]);
</script>

{#if item?.category === 'tricks'}
  <span class="emoji" aria-hidden="true">{TRICK_EMOJI[item.trick]}</span>
{:else if item}
  <svg viewBox={previewBox(id)} aria-hidden="true" focusable="false" data-picture={id}>
    {#if item.category === 'home'}
      <Backdrop />
      <Scene part="back" />
      <Scene part="front" />
    {:else if item.category === 'sky'}
      <Backdrop />
      <Scene still />
    {:else if owl}
      <owl.prop {...owl.args} />
    {:else if Food}
      <Food />
    {:else if Scene}
      <Scene still />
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
