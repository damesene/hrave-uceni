<script lang="ts">
  import Basket from '#lib/garden/art/Basket.svelte';
  import WateringCan from '#lib/garden/art/WateringCan.svelte';
  import { cellKey, openAreas, type GardenState } from '#lib/garden/garden.js';
  import AreaGrounds from './art/AreaGrounds.svelte';
  import Scenery from './art/Scenery.svelte';
  import WorldTree from './art/WorldTree.svelte';
  import { bedBox, bedTools, CAN_BOX, TREE, weedPlace, WORLD } from './layout.js';
  import { placeOfArea } from './places.js';
  import WorldBed from './WorldBed.svelte';

  /**
   * A small live picture of the owl's world ("Můj pokrok", the tile "U sovy";
   * owner, 2026-12-14): the world's own drawings (the scenery, the areas'
   * ground, the tree, every open bed with its plants, weeds and fruit, the can
   * and the basket), the whole world fitted into the box it is given and
   * centred, the scenery going on at its sides as it does round the big map.
   * Nothing in it can be tapped or focused (`inert`): the tile around it is the
   * link. Still: no idle motion, no request.
   */
  interface Props {
    garden: GardenState;
  }

  let { garden }: Props = $props();

  let width = $state(0);
  let height = $state(0);
  const W = WORLD.width;
  const H = WORLD.height;

  const beds = $derived(
    openAreas(garden).flatMap((id) => {
      const p = placeOfArea(id);
      const bed = garden.areas[id];
      return p && bed ? [{ id, place: p, bed, box: bedBox(p, bed.columns, false) }] : [];
    }),
  );
  /** The weeds of a bed where the world draws them (`weedPlace`: at a plant's foot or in its cell). */
  const weedsIn = (area: string, bed: (typeof beds)[number]['bed']) =>
    garden.weeds.flatMap((w) =>
      w.area === area ? [{ ...weedPlace(bed, w), item: 'weed', key: cellKey(w) }] : [],
    );

  /** The whole world fits: the smaller of the two scales, centred. */
  const k = $derived(width > 0 && height > 0 ? Math.min(width / W, height / H) : 0);
  const left = $derived(k > 0 ? (width / k - W) / 2 : 0);
  const top = $derived(k > 0 ? (height / k - H) / 2 : 0);
  const basket = $derived(
    Object.entries(garden.basket).flatMap(([id, n]) => Array.from({ length: n ?? 0 }, () => id)),
  );
</script>

<div
  class="preview"
  bind:clientWidth={width}
  bind:clientHeight={height}
  inert
  aria-hidden="true"
  data-testid="world-preview"
  style="--horizon: {(top + WORLD.horizon) * k}px"
>
  {#if k > 0}
    <div class="world" style="transform: scale({k}) translate({left}px, {top}px)">
      <svg class="art" viewBox="0 0 {W} {H}">
        <Scenery still />
        <AreaGrounds open={Object.keys(garden.areas)} />
        <g transform="translate({TREE.x} {TREE.y}) scale({TREE.k})">
          <WorldTree still />
        </g>
      </svg>
      {#each beds as b (b.id)}
        {@const tools = bedTools(b.place)}
        <div class="bed" style="left: {b.box.x}px; top: {b.box.y}px">
          <WorldBed
            area={b.id}
            bed={b.bed}
            column={{ kind: 'max' }}
            cell={b.box.cell}
            row={b.box.row}
            balance={0}
            fx={{}}
            weeds={weedsIn(b.id, b.bed)}
            still
            onplant={() => {}}
            oncell={() => {}}
            onfruit={() => {}}
            onweed={() => {}}
            oncolumn={() => {}}
          />
        </div>
        <svg
          class="tool"
          style="left: {tools.can.x}px; top: {tools.can
            .y}px; width: {CAN_BOX.width}px; height: {CAN_BOX.height}px"
          viewBox="0 0 120 90"
        >
          <WateringCan level={garden.water} />
        </svg>
        <svg
          class="tool"
          style="left: {tools.basket.x}px; top: {tools.basket.y}px; width: 92px; height: 80px"
          viewBox="-50 -80 100 84"
        >
          <Basket produce={basket} />
        </svg>
      {/each}
      <svg class="night" viewBox="0 0 {W} {H}">
        <rect x={-W} width={3 * W} height={H} fill="#6c74b4" />
      </svg>
    </div>
  {/if}
</div>

<style>
  /* The big map's ground and sky (World.svelte's frame), so the world's sides
     go on in grass and sky. */
  .preview {
    background: linear-gradient(#a5dcf7, #e6f6ff var(--horizon), #b7df95 var(--horizon), #86c46a);
    position: relative;
    width: 100%;
    height: 100%;
    overflow: hidden;
    pointer-events: none;
    user-select: none;
  }
  .world {
    position: absolute;
    left: 0;
    top: 0;
    width: 1080px;
    height: 1000px;
    transform-origin: 0 0;
  }
  .art,
  .night {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    /* The scenery goes on past the world's sides, as round the big map. */
    overflow: visible;
  }
  .bed,
  .tool {
    position: absolute;
    overflow: visible;
  }
  /* The world's night (World.svelte's tint, kept simple): the land under the moon. */
  .night {
    display: none;
    mix-blend-mode: multiply;
  }
  :global(body:is(.evening, .night)) .night {
    display: block;
  }
  :global(body:is(.evening, .night)) .preview {
    background: linear-gradient(#171542, #3b3480 var(--horizon), #3d5a52 var(--horizon), #34504a);
  }
</style>
