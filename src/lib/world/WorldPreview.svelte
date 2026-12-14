<script lang="ts">
  import type { ResolvedPathname } from '$app/types';
  import Basket from '#lib/garden/art/Basket.svelte';
  import WateringCan from '#lib/garden/art/WateringCan.svelte';
  import { openAreas, type GardenState } from '#lib/garden/garden.js';
  import AreaGrounds from './art/AreaGrounds.svelte';
  import Scenery from './art/Scenery.svelte';
  import WorldTree from './art/WorldTree.svelte';
  import { bedBox, bedTools, CAN_BOX, TREE, weedCells, WORLD } from './layout.js';
  import { placeOfArea, weedAreas, type PlaceId } from './places.js';
  import WorldBed from './WorldBed.svelte';

  /**
   * A small live picture of the owl's world around one place ("Můj pokrok",
   * the tile "U sovy"; owner, 2026-12-14): the world's own drawings (the
   * scenery, the areas' ground, the tree, every open bed with its plants,
   * weeds and fruit, the can and the basket), shown across the world's
   * whole width (owner, 2026-12-14: more of the map), the rows around `place`
   * as the box's height allows, scaled to the box it is given. Nothing in it can be tapped or focused (`inert`):
   * the tile around it is the link. Still: no idle motion, no request.
   */
  interface Props {
    garden: GardenState;
    place: PlaceId;
    /** Where the weeds' links would go (they cannot be followed here). */
    weedHref: ResolvedPathname;
    /** How many world units of width the picture shows (default: the whole world's width). */
    span?: number;
  }

  let { garden, place, weedHref, span = WORLD.width }: Props = $props();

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
  /** The weeds in the beds that have them, as the world spreads them (`weedAreas`). */
  const weedAt = $derived(weedAreas(garden));
  const weedsIn = (area: string, bed: (typeof beds)[number]['bed']) => {
    const mine = weedAt.flatMap((a, index) => (a === area ? [index] : []));
    const cells = weedCells(bed, mine.length);
    return mine.map((index, i) => ({ ...cells[i]!, item: `weed-${index}`, href: weedHref, index }));
  };

  /** The middle of what is shown: the bed of `place`, else the place's middle. */
  const focus = $derived.by(() => {
    const b = beds.find((x) => x.place === place);
    if (b) return { x: b.box.x + b.box.width / 2, y: b.box.y + b.box.row };
    const t = bedTools(place);
    return { x: t.can.x + 130, y: t.can.y - 120 };
  });
  const k = $derived(width > 0 ? width / span : 0);
  /** The crop's top left, kept inside the world. */
  const left = $derived(Math.max(0, Math.min(W - span, focus.x - span / 2)));
  const top = $derived(k > 0 ? Math.max(0, Math.min(H - height / k, focus.y - height / k / 2)) : 0);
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
  data-place={place}
>
  {#if k > 0}
    <div class="world" style="transform: scale({k}) translate({-left}px, {-top}px)">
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
        <rect width={W} height={H} fill="#6c74b4" />
      </svg>
    </div>
  {/if}
</div>

<style>
  .preview {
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
</style>
