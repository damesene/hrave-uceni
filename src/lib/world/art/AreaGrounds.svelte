<svelte:options namespace="svg" />

<script lang="ts">
  import { BEEHIVE, GARDEN_YARD as Y, MEADOW_PATCH as M } from '../layout.js';

  /**
   * The ground of the areas in the world (owner, 2026-12-14): the Záhonek a
   * fenced yard of soil with furrows (its gate where the path comes in, its
   * right side the fence U plotu), Louka a mown patch in tall grass with wild
   * flowers and a beehive. An area not open yet is overgrown with tall grass
   * where its bed will be (its fence with a lock stands over it). Under the
   * beds; takes no taps.
   */
  let { open }: { open: readonly string[] } = $props();
  const yardOpen = $derived(open.includes('flowerbed'));
  const meadowOpen = $derived(open.includes('meadow'));

  const ring = (cx: number, cy: number, rx: number, ry: number, n: number, turn = 0) =>
    Array.from({ length: n }, (_, i) => {
      const a = ((i + turn) / n) * Math.PI * 2;
      return [Math.round(cx + Math.cos(a) * rx), Math.round(cy + Math.sin(a) * ry)] as const;
    });
  /** A tuft of tall grass standing on (x, y). */
  const tall = (x: number, y: number, k = 1) =>
    `M${x - 12 * k} ${y}L${x - 9 * k} ${y - 26 * k}L${x - 4 * k} ${y - 6 * k}L${x} ${y - 34 * k}L${x + 4 * k} ${y - 6 * k}L${x + 9 * k} ${y - 28 * k}L${x + 12 * k} ${y}Z`;
  /** Overgrown: a patch of tall grass over the place of a bed not open yet. */
  const overgrown = (cx: number, cy: number) => [
    ...ring(cx, cy, 104, 70, 18),
    ...ring(cx, cy, 62, 40, 10, 0.5),
    [cx, cy] as const,
  ];
  const WILD: [number, number, string][] = [
    [380, 250, '#f472b6'],
    [392, 334, '#facc15'],
    [420, 384, '#ffffff'],
    [690, 232, '#a78bfa'],
    [702, 300, '#f472b6'],
    [684, 380, '#facc15'],
    [470, 424, '#a78bfa'],
    [626, 426, '#ffffff'],
    [612, 196, '#facc15'],
    [462, 192, '#ffffff'],
  ];
  const gateEnd = Y.gate.x + Y.gate.width;
  const right = Y.x + Y.width;
  const bottom = Y.y + Y.height;
  const back = Y.y + 44;
</script>

<!-- Louka: the mown patch (or the overgrown place), the tall grass around it, wild flowers, the hive -->
<ellipse cx={M.cx} cy={M.cy} rx={M.rx} ry={M.ry} class="mown-edge" />
<ellipse cx={M.cx} cy={M.cy} rx={M.rx - 18} ry={M.ry - 16} class="mown" />
{#if !meadowOpen}
  <ellipse cx={M.cx} cy={M.cy + 12} rx="120" ry="86" class="wild" />
  {#each overgrown(M.cx, M.cy + 12) as [x, y], i (i)}
    <path d={tall(x, y + 16, 1.2)} class="grass-dark" />
    <path d={tall(x + 12, y + 22, 0.9)} class="grass" />
  {/each}
{/if}
{#each ring(M.cx, M.cy, M.rx + 8, M.ry + 6, 26) as [x, y], i (i)}
  <path d={tall(x, y + 14, 1.1)} class="grass-dark" />
  <path d={tall(x + 10, y + 18, 0.8)} class="grass" />
{/each}
{#each WILD as [x, y, c] (x)}
  <g transform="translate({x} {y})">
    <path d="M0 0V-16" class="stem" stroke-width="2" />
    {#each [0, 72, 144, 216, 288] as a (a)}
      <ellipse cx="0" cy="-23" rx="3.5" ry="6" transform="rotate({a} 0 -17)" fill={c} />
    {/each}
    <circle cx="0" cy="-17" r="3" fill="#f59e0b" />
  </g>
{/each}
<g transform="translate({BEEHIVE.x} {BEEHIVE.y - 26})">
  <rect x="-16" y="4" width="4" height="22" class="wood" />
  <rect x="12" y="4" width="4" height="22" class="wood" />
  <path d="M-22 6Q-24 -30 0 -36Q24 -30 22 6Z" class="hive" stroke-width="2" />
  <path d="M-21 -6H21M-19 -18H19M-12 -28H12" class="hive-band" stroke-width="2" />
  <ellipse cx="0" cy="0" rx="4" ry="3" fill="#5b3a12" />
</g>

<!-- Záhonek: the yard's soil with furrows (or overgrown), then its fence -->
<rect x={Y.x} y={Y.y} width={Y.width} height={Y.height} rx="34" class="soil-edge" />
<rect x={Y.x + 8} y={Y.y + 8} width={Y.width - 16} height={Y.height - 16} rx="28" class="soil" />
{#if yardOpen}
  {#each Array.from({ length: 6 }, (_, i) => Y.y + 64 + i * 32) as y (y)}
    <path d="M{Y.x + 24} {y}H{right - 24}" class="furrow" stroke-width="3" />
  {/each}
{:else}
  {#each overgrown(Y.x + Y.width / 2, Y.y + 150) as [x, y], i (i)}
    <path d={tall(x, y + 16, 1.2)} class="grass-dark" />
    <path d={tall(x + 12, y + 22, 0.9)} class="grass" />
  {/each}
{/if}
<g>
  <path
    d="M{Y.x} {back - 30}H{Y.gate.x}M{gateEnd} {back - 30}H{right}M{Y.x} {back - 10}H{Y.gate
      .x}M{gateEnd} {back - 10}H{right}"
    class="rail"
    stroke-width="5"
  />
  {#each Array.from({ length: 15 }, (_, i) => Y.x + 2 + i * 22).filter((x) => x < Y.gate.x - 4 || x > gateEnd) as x (x)}
    <path
      d="M{x} {back}V{back - 34}L{x + 6} {back - 42}L{x + 12} {back - 34}V{back}Z"
      class="picket"
    />
  {/each}
  {#each [Y.gate.x, gateEnd] as x (x)}
    <rect x={x - 5} y={back - 50} width="10" height="52" class="post" />
  {/each}
  <!-- its left side, toward us -->
  <path
    d="M{Y.x + 2} {back + 10}V{bottom + 6}M{Y.x - 10} {back + 20}V{bottom + 16}"
    class="rail"
    stroke-width="5"
  />
  {#each Array.from({ length: 8 }, (_, i) => back + 10 + i * 26) as y (y)}
    <path d="M{Y.x - 8} {y + 30}V{y}L{Y.x - 4} {y - 8}L{Y.x} {y}V{y + 30}Z" class="picket" />
  {/each}
  <!-- its right side, under the fence U plotu -->
  <path
    d="M{right} 734V{bottom + 6}M{right + 12} 744V{bottom + 16}"
    class="rail"
    stroke-width="5"
  />
  {#each Array.from({ length: 4 }, (_, i) => 744 + i * 26) as y (y)}
    <path
      d="M{right + 4} {y + 30}V{y}L{right + 8} {y - 8}L{right + 12} {y}V{y + 30}Z"
      class="picket"
    />
  {/each}
</g>

<style>
  .mown-edge {
    fill: #b5dd8f;
  }
  .mown {
    fill: #c6e8a3;
  }
  .wild {
    fill: #7fb85a;
  }
  .grass {
    fill: #6fb04a;
  }
  .grass-dark {
    fill: #4f9132;
  }
  .stem {
    stroke: #3f6212;
  }
  .wood {
    fill: #8a5326;
  }
  .hive {
    fill: #f2b84b;
    stroke: #a16207;
  }
  .hive-band {
    stroke: #c98a1c;
    fill: none;
  }
  .soil-edge {
    fill: #c8955c;
  }
  .soil {
    fill: #b9824a;
  }
  .furrow {
    stroke: #a87442;
    stroke-dasharray: 14 10;
  }
  .rail {
    stroke: #c08a4b;
    fill: none;
  }
  .picket {
    fill: #f1dcbb;
    stroke: #a16207;
    stroke-width: 2;
  }
  .post {
    fill: #a16207;
  }
</style>
