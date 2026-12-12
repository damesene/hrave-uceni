<script lang="ts">
  import type { ArithmeticKind } from '#lib/games/math/arithmetic.js';
  import { CANVAS, dotPicture } from '#lib/games/math/dots.js';

  interface Props {
    kind: ArithmeticKind;
    a: number;
    b: number;
  }

  let { kind, a, b }: Props = $props();

  const picture = $derived(dotPicture(kind, a, b));

  // Colours are in the style below (light and dark): the first operand green,
  // the second blue, dots taken away a muted green with a darker cross.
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
    class="frame"
    stroke-width="2"
  />

  {#each picture.boxes as box, i (i)}
    <rect
      class="box {box.operand}"
      x={box.x}
      y={box.y}
      width={box.w}
      height={box.h}
      rx="8"
      ry="8"
      stroke-width="2"
    />

    <!-- Dots clipped to their box -->
    <g clip-path="url(#rc{i})">
      {#each box.dots as dot, d (d)}
        <circle class="dot {box.operand}" cx={dot.cx} cy={dot.cy} r={dot.r} />
      {/each}
      {#each box.crossed as dot, d (d)}
        {@const arm = dot.r * ARM}
        <circle class="dot crossed" cx={dot.cx} cy={dot.cy} r={dot.r} />
        <line
          x1={dot.cx - arm}
          y1={dot.cy - arm}
          x2={dot.cx + arm}
          y2={dot.cy + arm}
          class="cross"
          stroke-width="2.5"
          stroke-linecap="round"
        />
        <line
          x1={dot.cx + arm}
          y1={dot.cy - arm}
          x2={dot.cx - arm}
          y2={dot.cy + arm}
          class="cross"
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
    /* Smaller on a short screen, so the keypad's last row stays in view. */
    max-width: clamp(160px, calc(100svh - 530px), 280px);
    aspect-ratio: 1;
    display: block;
    filter: drop-shadow(0 4px 12px rgba(0, 0, 0, 0.07));
    --frame-fill: rgba(255, 255, 255, 0.55);
    --frame-stroke: #e8e8e8;
    --a-dot: #5ba88a;
    --a-bg: rgba(91, 168, 138, 0.14);
    --a-stroke: #3d8c6b;
    --b-dot: #60a5fa;
    --b-bg: rgba(96, 165, 250, 0.14);
    --b-stroke: #3b82f6;
    --crossed-dot: #8baaa4;
    --crossed-cross: #4e7b73;
  }
  /* Dark themes: a dark see-through panel, faint column tints, bright dots (3:1). */
  :global(body.evening) .viz-svg,
  :global(body.night) .viz-svg {
    --frame-fill: rgba(15, 23, 42, 0.35);
    --frame-stroke: rgba(255, 255, 255, 0.22);
    --a-dot: #6ee7b7;
    --a-bg: rgba(52, 211, 153, 0.1);
    --a-stroke: #34d399;
    --b-dot: #93c5fd;
    --b-bg: rgba(96, 165, 250, 0.12);
    --b-stroke: #60a5fa;
    --crossed-dot: #8492a8;
    --crossed-cross: #1e293b;
  }
  .frame {
    fill: var(--frame-fill);
    stroke: var(--frame-stroke);
  }
  .box.a {
    fill: var(--a-bg);
    stroke: var(--a-stroke);
  }
  .box.b {
    fill: var(--b-bg);
    stroke: var(--b-stroke);
  }
  .dot.a {
    fill: var(--a-dot);
  }
  .dot.b {
    fill: var(--b-dot);
  }
  .dot.crossed {
    fill: var(--crossed-dot);
  }
  .cross {
    stroke: var(--crossed-cross);
  }

  /* A phone on its side: the dots fit the free height under the problem. */
  @media (orientation: landscape) and (max-height: 500px) {
    .viz-svg {
      max-width: calc(100svh - 260px);
    }
  }
</style>
