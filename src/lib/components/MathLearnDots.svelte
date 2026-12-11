<script lang="ts">
  import type { ArithmeticKind } from '#lib/games/math/arithmetic.js';
  import { CANVAS, dotPicture, type DotBox } from '#lib/games/math/dots.js';

  interface Props {
    kind: ArithmeticKind;
    a: number;
    b: number;
  }

  let { kind, a, b }: Props = $props();

  const picture = $derived(dotPicture(kind, a, b));

  /** Colours of a box by the operand it shows: the first green, the second blue. */
  const TONES: Record<DotBox['operand'], { dot: string; bg: string; stroke: string }> = {
    a: { dot: '#5BA88A', bg: 'rgba(91,168,138,0.14)', stroke: '#3d8c6b' },
    b: { dot: '#60A5FA', bg: 'rgba(96,165,250,0.14)', stroke: '#3b82f6' },
  };
  /** Dots taken away: a muted green with a darker cross. */
  const CROSSED = { dot: '#8BAAA4', cross: '#4E7B73' };
  /** Half the length of a cross arm along each axis, relative to the dot radius. */
  const ARM = 0.55;
</script>

<svg class="viz-svg" viewBox="0 0 {CANVAS} {CANVAS}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    {#each picture.boxes as box, i (i)}
      <clipPath id="rc{i}">
        <rect x={box.x} y={box.y} width={box.w} height={box.h} rx="8" />
      </clipPath>
    {/each}
  </defs>

  <!-- Outer frame -->
  <rect
    x={picture.frame.x}
    y={picture.frame.y}
    width={picture.frame.w}
    height={picture.frame.h}
    rx="14"
    ry="14"
    fill="rgba(255,255,255,0.55)"
    stroke="#E8E8E8"
    stroke-width="2"
  />

  {#each picture.boxes as box, i (i)}
    {@const tone = TONES[box.operand]}
    <rect
      x={box.x}
      y={box.y}
      width={box.w}
      height={box.h}
      rx="8"
      ry="8"
      fill={tone.bg}
      stroke={tone.stroke}
      stroke-width="2"
    />

    <!-- Dots clipped to their box -->
    <g clip-path="url(#rc{i})">
      {#each box.dots as dot, d (d)}
        <circle cx={dot.cx} cy={dot.cy} r={dot.r} fill={tone.dot} />
      {/each}
      {#each box.crossed as dot, d (d)}
        {@const arm = dot.r * ARM}
        <circle cx={dot.cx} cy={dot.cy} r={dot.r} fill={CROSSED.dot} />
        <line
          x1={dot.cx - arm}
          y1={dot.cy - arm}
          x2={dot.cx + arm}
          y2={dot.cy + arm}
          stroke={CROSSED.cross}
          stroke-width="2.5"
          stroke-linecap="round"
        />
        <line
          x1={dot.cx + arm}
          y1={dot.cy - arm}
          x2={dot.cx - arm}
          y2={dot.cy + arm}
          stroke={CROSSED.cross}
          stroke-width="2.5"
          stroke-linecap="round"
        />
      {/each}
    </g>
  {/each}
</svg>

<style>
  .viz-svg {
    width: 100%;
    max-width: 280px;
    aspect-ratio: 1;
    display: block;
    filter: drop-shadow(0 4px 12px rgba(0, 0, 0, 0.07));
  }
</style>
