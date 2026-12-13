<script lang="ts">
  import OwlGuide from '#lib/components/OwlGuide.svelte';
  import { FOOD_ART, SCENE_ART, SCENE_SPOTS, wornProps } from '#lib/nest/art.js';
  import Backdrop from '#lib/nest/art/Backdrop.svelte';
  import { SCENE_SLOTS, type SceneSlot } from '#lib/nest/catalogue.js';
  import type { NestState } from '#lib/nest/state.js';
  import type { OwlAnimation } from '#lib/owl/owl.js';

  /**
   * The owl's nest: the scene (viewBox 400 × 300) with the home, the sky
   * effect, the decorations and a friend, and the owl wearing her things. The
   * owl is a button: tapping it asks for a trick (`onowl`). `play` with a new
   * `run` plays an animation once (the owl is drawn anew); `eating` puts that
   * food in her wings with a happy face. Everything else is decorative.
   */
  interface Props {
    state: NestState;
    play?: OwlAnimation | null;
    /** A new number replays `play`. */
    run?: number;
    eating?: string | null;
    onowl?: () => void;
  }

  let { state, play = null, run = 0, eating = null, onowl }: Props = $props();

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
  const Sky = $derived(state.placed.sky ? SCENE_ART[state.placed.sky] : null);
  const back = $derived(placed('back'));
  const front = $derived(placed('front'));

  const worn = $derived(
    eating && FOOD_ART[eating]
      ? [...wornProps(state), { slot: 'hand' as const, prop: FOOD_ART[eating] }]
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
      : undefined,
  );
</script>

{#snippet spot(slot: SceneSlot, Art: (typeof SCENE_ART)[string], id: string)}
  <g
    data-spot={slot}
    data-item={id}
    transform="translate({SCENE_SPOTS[slot].x} {SCENE_SPOTS[slot].y})"
  >
    <Art />
  </g>
{/snippet}

<div class="scene" data-testid="nest-scene" data-home={state.placed.home}>
  <svg class="layer" viewBox="0 0 400 300" aria-hidden="true" focusable="false">
    <Backdrop />
    {#if Sky}
      <g data-spot="sky" data-item={state.placed.sky}><Sky /></g>
    {/if}
    <g data-spot="home" data-item={state.placed.home}><Home part="back" /></g>
    {#each back as { slot, Art, id } (slot)}
      {@render spot(slot, Art, id)}
    {/each}
  </svg>

  <button
    class="owl"
    type="button"
    onclick={onowl}
    aria-label="Sova: ťukni a předvede trik"
    data-testid="nest-owl"
  >
    {#key run}
      <OwlGuide {worn} {mood} play={eating ? 'eat' : play} />
    {/key}
  </button>

  <svg class="layer front" viewBox="0 0 400 300" aria-hidden="true" focusable="false">
    <Home part="front" />
    {#each front as { slot, Art, id } (slot)}
      {@render spot(slot, Art, id)}
    {/each}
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

  /* The owl (viewBox 240 × 222) at 0.72 scene units per owl unit: her feet (owl y 189) at the nest's floor (y 214). */
  .owl {
    position: absolute;
    left: 28.4%;
    top: 26%;
    width: 43.2%;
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
