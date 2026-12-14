<script lang="ts">
  import OwlGuide from '#lib/components/OwlGuide.svelte';
  import {
    FOOD_ART,
    SCENE_ART,
    SCENE_OWL,
    SCENE_SKY,
    SCENE_SPELL_CLEAR,
    SCENE_SPOTS,
    wornProps,
  } from '#lib/nest/art.js';
  import Backdrop from '#lib/nest/art/Backdrop.svelte';
  import HueFilters from '#lib/nest/art/HueFilters.svelte';
  import TrickShow from '#lib/nest/art/TrickShow.svelte';
  import { isTrick, TRICKS } from '#lib/nest/tricks.js';
  import { SCENE_SLOTS, type SceneSlot } from '#lib/nest/catalogue.js';
  import { hueFilter, hueOf } from '#lib/nest/colors.js';
  import type { SpellId } from '#lib/nest/spells.js';
  import type { NestState } from '#lib/nest/state.js';
  import type { OwlAnimation } from '#lib/owl/owl.js';
  import { isSkyItem } from '#lib/sky/behaviours.js';
  import SkyEffect from '#lib/sky/SkyEffect.svelte';

  /**
   * The owl's nest: the scene (viewBox 400 × 300) with the home, the sky
   * effect, the decorations and a friend, and the owl wearing her things. The
   * owl is a button: tapping it asks for a trick (`onowl`). `play` with a new
   * `run` plays an animation once (the owl is drawn anew); with `showing` a
   * trick is a show (src/lib/nest/tricks.ts): her pose for it, particles and
   * a shout around her (`TrickShow`), until the page ends it. `eating` puts
   * that food in her wings with a happy face. Everything else is decorative.
   */
  interface Props {
    state: NestState;
    play?: OwlAnimation | null;
    /** A new number replays `play`. */
    run?: number;
    /** A trick in `play` is shown (pose, particles, shout) while this is true. */
    showing?: boolean;
    eating?: string | null;
    /** Spells cast for today (F6), over the nest. */
    spells?: readonly SpellId[];
    /** Her speech bubble from the nest; off where she already speaks (Můj pokrok's greeting). */
    bubble?: boolean;
    onowl?: () => void;
  }

  let {
    state,
    play = null,
    run = 0,
    showing = false,
    bubble = true,
    eating = null,
    spells = [],
    onowl,
  }: Props = $props();
  const uid = $props.id();
  /** A recoloured thing's filter in one of the two layers (each has its own defs). */
  const tint = (layer: 'back' | 'front', id: string) =>
    hueFilter(`${uid}-${layer}`, hueOf(state, id));

  const placed = (layer: 'back' | 'front') =>
    SCENE_SLOTS.filter(
      (slot) =>
        slot !== 'home' &&
        slot !== 'sky' &&
        SCENE_SPOTS[slot].layer === layer &&
        state.placed[slot] &&
        SCENE_ART[state.placed[slot]!],
    ).map((slot) => ({ slot, Art: SCENE_ART[state.placed[slot]!], id: state.placed[slot]! }));

  const Home = $derived(SCENE_ART[state.placed.home ?? 'home-nest']);
  const sky = $derived(isSkyItem(state.placed.sky) ? state.placed.sky : null);
  const back = $derived(placed('back'));
  const front = $derived(placed('front'));

  /** The trick being shown, if one is. */
  const trick = $derived(showing && !eating && isTrick(play) ? play : null);
  /** What the owl wears; during a show its shout takes the speech bubble's place. */
  const worn = $derived(
    eating && FOOD_ART[eating]
      ? [...wornProps(state), { slot: 'hand' as const, prop: FOOD_ART[eating] }]
      : trick || !bubble
        ? wornProps(state).filter((w) => w.slot !== 'bubble')
        : wornProps(state),
  );
  const mood = $derived(
    eating
      ? {
          eyes: 'smile' as const,
          mouth: 'open' as const,
          blush: true,
          wings: ['hold', 'hold'] as ['hold', 'hold'],
        }
      : trick
        ? TRICKS[trick].pose
        : undefined,
  );
</script>

{#snippet spot(slot: SceneSlot, Art: (typeof SCENE_ART)[string], id: string)}
  <g
    data-spot={slot}
    data-item={id}
    data-hue={hueOf(state, id) || undefined}
    transform="translate({SCENE_SPOTS[slot].x} {SCENE_SPOTS[slot].y})"
  >
    <g filter={tint(SCENE_SPOTS[slot].layer, id)}><Art /></g>
  </g>
{/snippet}

<div class="scene" data-testid="nest-scene" data-home={state.placed.home}>
  <svg class="layer" viewBox="0 0 400 300" aria-hidden="true" focusable="false">
    <HueFilters uid="{uid}-back" />
    <Backdrop />
    {#if sky}
      <g data-spot="sky" data-item={sky}><SkyEffect effect={sky} box={SCENE_SKY} /></g>
    {/if}
    <g
      data-spot="home"
      data-item={state.placed.home}
      filter={tint('back', state.placed.home ?? 'home-nest')}
    >
      <Home part="back" />
    </g>
    {#each back as { slot, Art, id } (slot)}
      {@render spot(slot, Art, id)}
    {/each}
  </svg>

  <button
    class="owl"
    type="button"
    onclick={onowl}
    style="left: {SCENE_OWL.x / 4}%; top: {SCENE_OWL.y / 3}%; width: {SCENE_OWL.width / 4}%"
    aria-label="Sova: ťukni a předvede trik"
    data-testid="nest-owl"
  >
    {#key run}
      <OwlGuide {worn} {mood} play={eating ? 'eat' : play} />
    {/key}
  </button>

  <svg class="layer front" viewBox="0 0 400 300" aria-hidden="true" focusable="false">
    <HueFilters uid="{uid}-front" />
    <g filter={tint('front', state.placed.home ?? 'home-nest')}><Home part="front" /></g>
    {#each front as { slot, Art, id } (slot)}
      {@render spot(slot, Art, id)}
    {/each}
    {#if spells.length}
      <g data-testid="nest-spells" data-spells={spells.join(' ')}>
        {#each spells as spell (spell)}
          <SkyEffect effect={spell} box={SCENE_SKY} clear={SCENE_SPELL_CLEAR} />
        {/each}
      </g>
    {/if}
    {#if trick}
      {#key run}<TrickShow {trick} />{/key}
    {/if}
  </svg>
</div>

<style>
  .scene {
    position: relative;
    width: 100%;
    aspect-ratio: 4 / 3;
    border-radius: var(--radius-lg);
    box-shadow: var(--shadow-md);
  }

  .layer {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    overflow: hidden;
    border-radius: var(--radius-lg);
  }
  .front {
    pointer-events: none;
  }

  /* The owl in her box (`SCENE_OWL`, set inline). */
  .owl {
    position: absolute;
    padding: 0;
    border: 0;
    background: none;
    cursor: pointer;
    border-radius: var(--radius-lg);
    min-height: 48px;
  }
  .owl :global(.owl-guide) {
    pointer-events: none;
  }
</style>
