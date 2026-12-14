<script lang="ts">
  import { FOOTPRINT, type PlantKind } from '../seeds.js';

  /**
   * A plant's shape as a small bed: 2 rows of `columns` cells on soil, the
   * cells the plant takes filled (a flower one, a bush a column, a tree
   * 2 × 2). Decorative unless it gets a `label`.
   */
  let {
    kind,
    columns = 3,
    label = null,
  }: { kind: PlantKind; columns?: number; label?: string | null } = $props();

  const CELL = 16;
  const GAP = 3;
  const PAD = 4;
  const fp = $derived(FOOTPRINT[kind]);
  const w = $derived(PAD * 2 + columns * CELL + (columns - 1) * GAP);
  const h = PAD * 2 + 2 * CELL + GAP;
</script>

<svg
  viewBox="0 0 {w} {h}"
  width={w}
  height={h}
  role={label ? 'img' : undefined}
  aria-label={label ?? undefined}
  aria-hidden={label ? undefined : 'true'}
  focusable="false"
  data-kind={kind}
>
  <rect width={w} height={h} rx="6" fill="#8a5326" />
  {#each Array.from({ length: columns }, (_, c) => c) as c (c)}
    {#each [0, 1] as r (r)}
      {@const on = c < fp.cols && r < fp.rows}
      <rect
        x={PAD + c * (CELL + GAP) + (on ? 0 : 0.75)}
        y={PAD + r * (CELL + GAP) + (on ? 0 : 0.75)}
        width={on ? CELL : CELL - 1.5}
        height={on ? CELL : CELL - 1.5}
        rx="3"
        fill={on ? '#4ade80' : 'none'}
        stroke={on ? '#166534' : '#f5e6d3'}
        stroke-width="1.5"
        stroke-dasharray={on ? undefined : '3 2'}
        data-on={on}
      />
    {/each}
  {/each}
</svg>

<style>
  svg {
    display: inline-block;
    flex: none;
    vertical-align: middle;
  }
</style>
