<script lang="ts">
  import type { ResolvedPathname } from '$app/types';
  import { ACORN_FORMS } from '#lib/acorns.js';
  import { plural } from '#lib/czech.js';
  import Plant from '#lib/garden/art/Plant.svelte';
  import ProducePicture from '#lib/garden/art/ProducePicture.svelte';
  import Weed from '#lib/garden/art/Weed.svelte';
  import {
    fullGrowth,
    harvestYield,
    plantAt,
    plantKind,
    stage,
    type AreaState,
    type Plant as PlantState,
    type PlantMove,
  } from '#lib/garden/garden.js';
  import { cellsText, FOOTPRINT, getSeed } from '#lib/garden/seeds.js';
  import type { ColumnOffer } from '#lib/state/garden.js';

  /**
   * One area's bed in the owl's world: 2 rows of soil and its columns, a
   * raised wooden bed seen from the front, its soil split into plots: an
   * empty cell is a plot of its own with a dashed edge (a button: sow), a
   * plant's cells one plot of its shape (a flower a cell, a bush a column, a
   * tree 2 × 2), so its size shows at a glance. A plant is a button, a drop
   * target for the carried can (`data-plant`) and can be pressed and dragged
   * to move it (`onplantdown`, the world runs the drag); its drops so far
   * show as pips while it grows. Fruit hangs on it (a tap picks it), weeds
   * stand in the soil (a link to the weed's question). The plant whose menu
   * is open (`selected`) or that is being moved (`chosen`) has a bright frame
   * and its cells in words over it. While moving, every cell is a button
   * (`garden-spot-...`): where it can go is tinted green, and the `preview`
   * draws the plant and every plant that would make room at their new
   * places. The next column is a fence beside the bed: its price, or a
   * padlock. Sizes are in world units (the world is scaled as a whole).
   */
  interface Props {
    area: string;
    bed: AreaState;
    column: ColumnOffer;
    cell: number;
    row: number;
    balance: number;
    /** A short reaction per plant (`col:row`): poured, grew, or nothing to pour. */
    fx: Record<string, string>;
    weeds: { item: string; href: ResolvedPathname; col: number; row: number; index: number }[];
    /** While moving a plant: whether a tap on a cell moves it there, or why not. */
    target?: (col: number, row: number) => null | { ok: true } | { ok: false; text: string };
    /** The plant being moved. */
    chosen?: PlantState | null;
    /** The plant whose menu is open. */
    selected?: PlantState | null;
    /** Where the moved plant would go and who makes room (the first tap, or under the finger). */
    preview?: { col: number; row: number; moves: PlantMove[] } | null;
    /** A plant is being dragged: the cells are no buttons then (the pointer is the plant's). */
    dragging?: boolean;
    still?: boolean;
    onplant: (plant: PlantState) => void;
    /** A press on a plant (the world decides whether it becomes a drag). */
    onplantdown?: (e: PointerEvent, plant: PlantState) => void;
    oncell: (col: number, row: number) => void;
    onfruit: (plant: PlantState) => void;
    oncolumn: () => void;
  }

  let {
    area,
    bed,
    column,
    cell,
    row,
    balance,
    fx,
    weeds,
    target = () => null,
    chosen = null,
    selected = null,
    preview = null,
    dragging = false,
    still = false,
    onplant,
    onplantdown = () => {},
    oncell,
    onfruit,
    oncolumn,
  }: Props = $props();

  const fence = $derived(column.kind !== 'max');
  const width = $derived((bed.columns + (fence ? 0.7 : 0)) * cell);
  const VIEW = {
    flower: '-42 -100 84 104',
    bush: '-42 -190 84 194',
    tree: '-84 -190 168 194',
  } as const;
  /** Where fruit hangs on a plant, as shares of its box. */
  const FRUIT_AT = {
    flower: [
      [0.74, 0.62],
      [0.26, 0.66],
      [0.5, 0.3],
    ],
    bush: [
      [0.3, 0.5],
      [0.7, 0.36],
      [0.45, 0.2],
    ],
    tree: [
      [0.36, 0.34],
      [0.64, 0.28],
      [0.5, 0.14],
    ],
  } as const;

  const empty = $derived.by(() => {
    const out: { col: number; row: number }[] = [];
    for (let c = 0; c < bed.columns; c++)
      for (let r = 0; r < 2; r++) if (plantAt(bed, c, r) < 0) out.push({ col: c, row: r });
    return out;
  });

  const name = (p: PlantState) => getSeed(p.seed)!.name;
  function label(p: PlantState): string {
    const s = stage(p);
    const now =
      s === 'grown'
        ? plantKind(p) === 'flower'
          ? 'kvete'
          : 'v plné kráse'
        : `${p.growth} z ${fullGrowth({ kind: plantKind(p) })} kapek`;
    const base = `${name(p)}, ${now}`;
    return s === 'grown' ? base : `${base}, zalít`;
  }
  const same = (a: PlantState | null | undefined, b: PlantState | null | undefined) =>
    !!a && !!b && a.col === b.col && a.row === b.row;

  /** A plot's box: its cells' soil, from the top row's soil line to the bottom one's. */
  const plotBox = (c: number, r: number, cols: number, rows: number) =>
    `left: ${c * cell + 4}px; top: ${r * row + row * 0.54}px; width: ${cols * cell - 8}px; height: ${
      (rows - 1) * row + row * 0.52
    }px`;
  const plots = $derived([
    ...empty.map((e) => ({ key: `e${e.col}-${e.row}`, c: e.col, r: e.row, cols: 1, rows: 1 })),
    ...bed.plants.map((p) => ({
      key: `p${p.col}-${p.row}`,
      c: p.col,
      r: p.row,
      ...FOOTPRINT[plantKind(p)],
    })),
  ]);
  /** The plant framed: the one moved, else the one whose menu is open. */
  const framed = $derived(chosen ?? selected);
  const moving = $derived(!!chosen);

  /** Every cell, while moving: the spots' buttons. */
  const cells = $derived(
    Array.from({ length: bed.columns * 2 }, (_, i) => ({ col: Math.floor(i / 2), row: i % 2 })),
  );
  const inChosen = (c: number, r: number) =>
    !!chosen && plantAt(bed, c, r) === bed.plants.findIndex((p) => same(p, chosen));
  const inPreview = (c: number, r: number) => {
    if (!preview || !chosen) return false;
    const fp = FOOTPRINT[plantKind(chosen)];
    return (
      c >= preview.col && c < preview.col + fp.cols && r >= preview.row && r < preview.row + fp.rows
    );
  };
  /** The plants that would move in the preview (their old places dim). */
  const leaving = $derived(new Set(preview?.moves.map((m) => m.index) ?? []));
  function spotLabel(c: number, r: number): string {
    const where = `Políčko ${c + 1}, ${r === 0 ? 'nahoře' : 'dole'}`;
    if (inChosen(c, r)) return `${name(chosen!)}: nechat, kde je`;
    const t = target(c, r);
    if (!t) return where;
    if (!t.ok) return `${where}: ${t.text}`;
    return `${where}: ${inPreview(c, r) ? 'přesadit sem, potvrdit' : 'přesadit sem'}`;
  }
</script>

<div
  class="bed"
  style="--cell: {cell}px; --row: {row}px; width: {width}px; height: {row * 2 + 26}px"
  data-testid="garden-bed-{area}"
  data-columns={bed.columns}
>
  <div class="soil" style="width: {bed.columns * cell}px" aria-hidden="true">
    <div class="surface" style="top: {row * 0.48}px; height: {row * 1.64}px"></div>
    <div class="planks"></div>
    {#each plots as pl (pl.key)}
      <div
        class="plot"
        class:free={pl.key.startsWith('e')}
        style={plotBox(pl.c, pl.r, pl.cols, pl.rows)}
        data-testid="garden-plot-{area}-{pl.c}-{pl.r}"
        data-cells={pl.cols * pl.rows}
      ></div>
    {/each}
  </div>

  {#each empty as c (`${c.col}-${c.row}`)}
    <button
      type="button"
      class="cell"
      style="left: {c.col * cell}px; top: {c.row * row}px; width: {cell}px; height: {row}px"
      aria-label="Volné místo, zasadit"
      tabindex={moving ? -1 : undefined}
      aria-hidden={moving ? 'true' : undefined}
      data-testid="garden-cell-{area}-{c.col}-{c.row}"
      onclick={() => oncell(c.col, c.row)}
    ></button>
  {/each}

  {#each bed.plants as p (`${p.col}-${p.row}`)}
    {@const kind = plantKind(p)}
    {@const fp = FOOTPRINT[kind]}
    {@const full = fullGrowth({ kind })}
    {@const seed = getSeed(p.seed)!}
    <button
      type="button"
      class="plant {fx[`${p.col}:${p.row}`] ?? ''}"
      class:is-chosen={same(p, chosen)}
      class:leaving={leaving.has(bed.plants.indexOf(p))}
      data-plant="{area}:{p.col}:{p.row}"
      data-testid="garden-plant-{area}-{p.col}-{p.row}"
      data-seed={p.seed}
      data-kind={kind}
      data-stage={stage(p)}
      data-growth={p.growth}
      aria-label={label(p)}
      tabindex={moving ? -1 : undefined}
      aria-hidden={moving ? 'true' : undefined}
      style="left: {p.col * cell}px; top: {p.row * row}px; width: {fp.cols *
        cell}px; height: {fp.rows * row}px"
      onclick={() => onplant(p)}
      onpointerdown={(e) => onplantdown(e, p)}
      oncontextmenu={(e) => e.preventDefault()}
    >
      <svg viewBox={VIEW[kind]} preserveAspectRatio="xMidYMax meet" aria-hidden="true">
        <Plant {seed} stage={stage(p)} produce={0} {still} />
      </svg>
      {#if p.growth < full}
        <span class="pips" aria-hidden="true">
          {#each Array.from({ length: full }, (_, i) => i) as i (i)}
            <svg viewBox="-6 -9 12 16" class:full={i < p.growth}>
              <path d="M0 -8Q6 0 5 3A5 5 0 0 1 -5 3Q-6 0 0 -8Z" />
            </svg>
          {/each}
        </span>
      {/if}
      <span class="rain" aria-hidden="true">
        {#each [0, 1, 2] as i (i)}<i style="--i: {i}"></i>{/each}
      </span>
    </button>
    {#if seed.produce}
      {#each Array.from({ length: Math.min(3, harvestYield(p)) }, (_, i) => i) as i (i)}
        {@const at = FRUIT_AT[kind][i]!}
        <button
          type="button"
          class="fruit"
          aria-label="Utrhnout: {seed.name}"
          data-testid="garden-fruit-{area}-{p.col}-{p.row}-{i}"
          style="left: {p.col * cell + at[0] * fp.cols * cell}px; top: {p.row * row +
            at[1] * fp.rows * row}px"
          onclick={() => onfruit(p)}
        >
          <ProducePicture id={seed.produce} />
        </button>
      {/each}
    {/if}
  {/each}

  {#if framed}
    {@const fp = FOOTPRINT[plantKind(framed)]}
    <div
      class="framed"
      style={plotBox(framed.col, framed.row, fp.cols, fp.rows)}
      aria-hidden="true"
      data-testid="garden-framed-{area}"
    >
      <span class="cells-label" data-testid="garden-cells-label">
        {moving ? '↔️ ' : ''}{cellsText(plantKind(framed))}
      </span>
    </div>
  {/if}

  {#if chosen}
    {#each cells as c (`${c.col}-${c.row}`)}
      {#if target(c.col, c.row)?.ok}
        <div class="reach" style={plotBox(c.col, c.row, 1, 1)} aria-hidden="true"></div>
      {/if}
    {/each}
    {#if preview}
      {#each preview.moves as m (m.index)}
        {@const p = bed.plants[m.index]}
        {#if p}
          {@const kind = plantKind(p)}
          {@const fp = FOOTPRINT[kind]}
          <div
            class="ghost"
            class:own={same(p, chosen)}
            style={plotBox(m.col, m.row, fp.cols, fp.rows)}
            aria-hidden="true"
            data-testid="garden-ghost-{area}-{m.col}-{m.row}"
            data-seed={p.seed}
          >
            <svg viewBox={VIEW[kind]} preserveAspectRatio="xMidYMax meet">
              <Plant seed={getSeed(p.seed)!} stage="grown" produce={0} still />
            </svg>
            {#if !same(p, chosen)}
              <span class="badge">
                <svg viewBox="0 0 24 24">
                  <path
                    d="M4 8h13l-4-4M20 16H7l4 4"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="3"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                </svg>
              </span>
            {/if}
          </div>
        {/if}
      {/each}
    {/if}
    {#if !dragging}
      {#each cells as c (`${c.col}-${c.row}`)}
        {@const t = target(c.col, c.row)}
        {@const self = inChosen(c.col, c.row)}
        <button
          type="button"
          class="spot"
          style="left: {c.col * cell}px; top: {c.row * row}px; width: {cell}px; height: {row}px"
          aria-label={spotLabel(c.col, c.row)}
          data-testid="garden-spot-{area}-{c.col}-{c.row}"
          data-target={self ? 'self' : t?.ok ? 'ok' : 'no'}
          data-preview={inPreview(c.col, c.row) || undefined}
          onclick={() => oncell(c.col, c.row)}
        ></button>
      {/each}
    {/if}
  {/if}

  {#each weeds as w (w.index)}
    <a
      class="weed"
      href={w.href}
      aria-label="Plevel: vytrhnout"
      data-testid="garden-weed-{w.index}"
      data-item={w.item}
      style="left: {w.col * cell + cell * 0.5}px; top: {(w.row + 0.86) * row}px"
    >
      <svg viewBox="-30 -50 60 54" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
        <Weed {still} />
      </svg>
    </a>
  {/each}

  {#if column.kind !== 'max'}
    {@const buyable = column.kind === 'buy' && balance >= column.price}
    <button
      type="button"
      class="fence"
      class:locked={column.kind === 'locked'}
      style="left: {bed.columns * cell}px; width: {Math.max(48, cell * 0.7)}px"
      aria-label={column.kind === 'buy'
        ? `Rozšířit záhon za ${plural(column.price, ACORN_FORMS)}`
        : 'Zamčený sloupeček'}
      data-testid="garden-column-{area}"
      data-state={column.kind === 'locked' ? 'locked' : buyable ? 'buy' : 'short'}
      data-column={column.number}
      onclick={oncolumn}
    >
      <svg viewBox="0 0 50 160" preserveAspectRatio="none" aria-hidden="true">
        <path
          d="M6 160V24l6-10 6 10v136M32 160V24l6-10 6 10v136"
          fill="#e7c9a0"
          stroke="#a16207"
          stroke-width="2"
        />
        <rect x="0" y="52" width="50" height="9" fill="#c08a4b" />
        <rect x="0" y="118" width="50" height="9" fill="#c08a4b" />
      </svg>
      <span class="sign" aria-hidden="true">{column.kind === 'buy' ? '➕' : '🔒'}</span>
    </button>
  {/if}
</div>

<style>
  .bed {
    position: relative;
  }
  .soil {
    position: absolute;
    inset: 0 auto 0 0;
  }
  /* One soil surface; the plots are dug into it. */
  .surface {
    position: absolute;
    left: 0;
    right: 0;
    background: #5b3419;
    border-radius: 18px 18px 6px 6px;
  }
  .plot {
    position: absolute;
    border-radius: 12px;
    background: #8b5a32;
    box-shadow: inset 0 3px 0 rgb(0 0 0 / 0.18);
  }
  /* An empty cell: dug soil with a dashed edge (the hole). */
  .plot.free {
    background: #7a4c29;
    outline: 2px dashed rgb(255 255 255 / 0.5);
    outline-offset: -6px;
  }
  .planks {
    position: absolute;
    left: -6px;
    right: -6px;
    bottom: 0;
    height: 30px;
    background: repeating-linear-gradient(90deg, #b7793f 0 46px, #a0652f 46px 48px);
    border-radius: 6px;
    border-top: 4px solid #8a5326;
  }
  button,
  a {
    position: absolute;
    padding: 0;
    border: 0;
    background: none;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
  }
  .cell {
    border-radius: 10px;
  }
  .plant {
    border-radius: 12px;
  }
  .plant > svg {
    position: absolute;
    left: 0;
    width: 100%;
    bottom: calc(var(--row) * 0.18);
    height: 122%;
    overflow: visible;
  }
  /* A long press lifts the plant (World.svelte): no callout or selection over it. */
  .plant {
    -webkit-touch-callout: none;
    user-select: none;
  }
  .plant.leaving > svg {
    opacity: 0.35;
  }
  /*
   * Over the night's tint (z-index 8 in the world): the frame, the green
   * cells and the preview stay bright at night; they take no taps.
   */
  .framed,
  .reach,
  .ghost {
    position: absolute;
    pointer-events: none;
  }
  .framed {
    z-index: 12;
    border: 4px solid #facc15;
    border-radius: 14px;
    box-shadow:
      0 0 0 3px rgb(250 204 21 / 0.35),
      0 0 18px rgb(250 204 21 / 0.6);
  }
  .cells-label {
    position: absolute;
    left: 50%;
    bottom: calc(100% + var(--row) * 0.55);
    transform: translateX(-50%);
    white-space: nowrap;
    padding: 3px 10px;
    border-radius: 999px;
    background: #facc15;
    color: #422006;
    font: 800 14px/1.2 var(--font-display);
    box-shadow: 0 2px 6px rgb(0 0 0 / 0.2);
  }
  .reach {
    z-index: 10;
    border-radius: 12px;
    background: rgb(134 239 172 / 0.55);
    outline: 3px solid #16a34a;
    outline-offset: -3px;
  }
  .ghost {
    z-index: 11;
    border-radius: 14px;
    border: 4px dashed #16a34a;
    background: rgb(220 252 231 / 0.6);
  }
  .ghost.own {
    border-style: solid;
    background: rgb(220 252 231 / 0.8);
  }
  .ghost > svg {
    position: absolute;
    left: 0;
    bottom: 10%;
    width: 100%;
    height: 150%;
    opacity: 0.75;
    overflow: visible;
  }
  .badge {
    position: absolute;
    left: 50%;
    bottom: -14px;
    transform: translateX(-50%);
    display: grid;
    place-items: center;
    width: 30px;
    height: 30px;
    border-radius: 50%;
    background: #16a34a;
    color: #fff;
  }
  .badge svg {
    width: 20px;
    height: 20px;
  }
  /* While moving, every cell is a button over everything in the bed. */
  .spot {
    z-index: 13;
    border-radius: 12px;
  }
  .pips {
    position: absolute;
    left: 50%;
    bottom: 2px;
    transform: translateX(-50%);
    display: flex;
    gap: 2px;
    padding: 2px 5px;
    border-radius: 999px;
    background: rgb(255 255 255 / 0.85);
  }
  .pips svg {
    width: 11px;
    height: 15px;
    fill: none;
    stroke: #0284c7;
    stroke-width: 1.6;
  }
  .pips svg.full {
    fill: var(--water-drop);
  }
  .rain {
    position: absolute;
    inset: 0;
    pointer-events: none;
    opacity: 0;
  }
  .rain i {
    position: absolute;
    top: 10%;
    left: calc(30% + var(--i) * 18%);
    width: 8px;
    height: 12px;
    border-radius: 50% 50% 50% 50% / 60% 60% 40% 40%;
    background: var(--water-drop);
  }
  .plant.pour .rain {
    opacity: 1;
  }
  .plant.pour .rain i {
    animation: fall 0.7s ease-in calc(var(--i) * 0.12s) both;
  }
  @keyframes fall {
    from {
      transform: translateY(-20px);
      opacity: 1;
    }
    to {
      transform: translateY(50px);
      opacity: 0;
    }
  }
  .plant.pour > svg {
    animation: pop 0.6s ease-out;
  }
  @keyframes pop {
    40% {
      transform: scale(1.1);
    }
  }
  :global(.drag-over) {
    outline: 4px dashed var(--water-drop);
    outline-offset: -2px;
  }
  .fruit {
    width: 48px;
    height: 48px;
    margin: -24px 0 0 -24px;
    border-radius: 50%;
    z-index: 2;
  }
  .fruit :global(svg) {
    width: 34px;
    height: 42px;
    margin: 3px auto 0;
  }
  /* A weed stands in its cell's soil: its foot on the row's soil line, centred in the cell. */
  .weed {
    width: max(56px, calc(var(--cell) * 0.95));
    height: max(52px, calc(var(--row) * 0.74));
    transform: translate(-50%, -100%);
    z-index: 3;
    border-radius: 12px;
  }
  .weed svg {
    width: 100%;
    height: 100%;
    overflow: visible;
  }
  .fence {
    top: calc(var(--row) * 0.35);
    bottom: 0;
  }
  .fence svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  .sign {
    position: absolute;
    top: 34%;
    left: 50%;
    transform: translateX(-50%);
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    border-radius: 50%;
    background: #fef3c7;
    border: 3px solid #a16207;
    font-size: 20px;
  }
  button:focus-visible,
  a:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: 2px;
  }
</style>
