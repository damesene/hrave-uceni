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
  } from '#lib/garden/garden.js';
  import { FOOTPRINT, getSeed } from '#lib/garden/seeds.js';
  import type { ColumnOffer } from '#lib/state/garden.js';

  /**
   * One area's bed in the owl's world: 2 rows of soil and its columns, a
   * raised wooden bed seen from the front. A plant stands in it (a flower a
   * cell, a bush a column, a tree 2 × 2), a button and a drop target for the
   * carried can (`data-plant`); its drops so far show as pips while it
   * grows. Fruit hangs on it (a tap picks it), weeds stand in the soil (a
   * link to the weed's question), an empty cell is a button (sow). The next
   * column is a fence beside the bed: its price, or a padlock. Sizes are in
   * world units (the world is scaled as a whole).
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
    /** While moving a plant: where a tap would put it, or why not. */
    target?: (col: number, row: number) => null | { ok: true } | { ok: false; text: string };
    chosen?: PlantState | null;
    still?: boolean;
    onplant: (plant: PlantState) => void;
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
    still = false,
    onplant,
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
    const t = target(p.col, p.row);
    const s = stage(p);
    const now =
      s === 'grown'
        ? plantKind(p) === 'flower'
          ? 'kvete'
          : 'v plné kráse'
        : `${p.growth} z ${fullGrowth({ kind: plantKind(p) })} kapek`;
    const base = `${name(p)}, ${now}`;
    if (t) return `${base}: ${t.ok ? 'prohodit sem' : t.text}`;
    return s === 'grown' ? base : `${base}, zalít`;
  }
  const isChosen = (p: PlantState) => !!chosen && chosen.col === p.col && chosen.row === p.row;
</script>

<div
  class="bed"
  style="--cell: {cell}px; --row: {row}px; width: {width}px; height: {row * 2 + 26}px"
  data-testid="garden-bed-{area}"
  data-columns={bed.columns}
>
  <div class="soil" style="width: {bed.columns * cell}px" aria-hidden="true">
    <div class="tier back"></div>
    <div class="tier front"></div>
    <div class="planks"></div>
  </div>

  {#each empty as c (`${c.col}-${c.row}`)}
    {@const t = target(c.col, c.row)}
    <button
      type="button"
      class="cell"
      class:target={t?.ok}
      class:is-off={t && !t.ok}
      style="left: {c.col * cell}px; top: {c.row * row}px; width: {cell}px; height: {row}px"
      aria-label={t ? `Volné místo: ${t.ok ? 'přesadit sem' : t.text}` : 'Volné místo, zasadit'}
      title={t && !t.ok ? t.text : undefined}
      data-testid="garden-cell-{area}-{c.col}-{c.row}"
      data-target={t ? (t.ok ? 'ok' : 'no') : undefined}
      onclick={() => oncell(c.col, c.row)}
    >
      <span class="hole" aria-hidden="true"></span>
    </button>
  {/each}

  {#each bed.plants as p (`${p.col}-${p.row}`)}
    {@const kind = plantKind(p)}
    {@const fp = FOOTPRINT[kind]}
    {@const full = fullGrowth({ kind })}
    {@const t = target(p.col, p.row)}
    {@const seed = getSeed(p.seed)!}
    <button
      type="button"
      class="plant {fx[`${p.col}:${p.row}`] ?? ''}"
      class:is-chosen={isChosen(p)}
      class:target={t?.ok}
      class:is-off={t && !t.ok}
      data-plant="{area}:{p.col}:{p.row}"
      data-testid="garden-plant-{area}-{p.col}-{p.row}"
      data-seed={p.seed}
      data-kind={kind}
      data-stage={stage(p)}
      data-growth={p.growth}
      data-target={t ? (t.ok ? 'ok' : 'no') : undefined}
      aria-label={label(p)}
      style="left: {p.col * cell}px; top: {p.row * row}px; width: {fp.cols *
        cell}px; height: {fp.rows * row}px"
      onclick={() => onplant(p)}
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
  .tier {
    position: absolute;
    left: 0;
    right: 0;
    height: calc(var(--row) * 0.36);
    background: #7c4a24;
    border-radius: 40% 40% 8px 8px / 60% 60% 8px 8px;
  }
  .tier.back {
    top: calc(var(--row) * 0.7);
    background: #6b3f1f;
  }
  .tier.front {
    top: calc(var(--row) * 1.7);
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
  .hole {
    position: absolute;
    left: 22%;
    right: 22%;
    bottom: 22%;
    height: 22%;
    border-radius: 50%;
    border: 2px dashed rgb(255 255 255 / 0.45);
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
  .target {
    outline: 3px solid var(--subject-ring);
    outline-offset: -2px;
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
