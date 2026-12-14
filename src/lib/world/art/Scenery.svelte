<svelte:options namespace="svg" />

<script lang="ts">
  import { CONIFER, CONIFERS, landPath } from '../layout.js';
  /**
   * the owl's world behind everything that can be tapped, in world
   * units (1080 × 880): the sky band at the top (far), hills, the forest edge
   * top right, the pond top left, a path of stepping stones between the
   * places, the garden fence bottom right, flowers and grass tufts. The tree,
   * the beds, the krmelec, the bowl and the animals are drawn over it.
   * Day and night colours by the theme (the page tints the land at night);
   * clouds drift and the pond ripples on `.move`.
   */
  let { still = false, bleed = 0 }: { still?: boolean; bleed?: number } = $props();
  const uid = $props.id();

  /** Stepping stones along a path of points, one about every 34 units. */
  function stones(points: [number, number][]): [number, number, number][] {
    const out: [number, number, number][] = [];
    for (let i = 0; i < points.length - 1; i++) {
      const [ax, ay] = points[i]!;
      const [bx, by] = points[i + 1]!;
      const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / 34));
      for (let k = 0; k < n; k++) {
        const t = k / n;
        out.push([ax + (bx - ax) * t, ay + (by - ay) * t, ((out.length * 37) % 34) - 17]);
      }
    }
    return out;
  }
  const PATH = stones([
    [326, 318],
    [350, 450],
    [420, 520],
    [560, 506],
    [700, 520],
    [790, 490],
    [840, 462],
  ]);
  const GATE = stones([
    [700, 520],
    [790, 610],
    [880, 700],
    [880, 750],
  ]);
  // Branches of the path to the beds: up to Louka's patch, down to the Záhonek's gate.
  const TO_BEDS = [
    ...stones([
      [556, 506],
      [540, 400],
    ]),
    ...stones([
      [556, 520],
      [539, 600],
    ]),
  ];
  const HOME = stones([
    [250, 932],
    [320, 918],
    [372, 890],
  ]);
  const DOWN = stones([
    [372, 890],
    [344, 760],
    [352, 610],
    [420, 520],
  ]);
  const ROUND: [number, number, number][] = [
    [800, 276, 1],
    [930, 280, 1.1],
    [1060, 290, 0.9],
    [850, 250, 0.8],
    [1160, 290, 1.1],
    [1300, 300, 1],
    [1440, 270, 0.9],
    [-80, 330, 1.1],
    [-200, 280, 0.9],
    [-120, 700, 1.3],
    [-300, 520, 1],
    [-160, 960, 1.2],
  ];
  const FLOWERS: [number, number, string][] = [
    [40, 580, 'w'],
    [70, 820, 'y'],
    [330, 700, 'p'],
    [300, 380, 'w'],
    [296, 560, 'y'],
    [700, 900, 'p'],
    [1040, 920, 'w'],
    [760, 900, 'y'],
    [20, 400, 'y'],
    [660, 410, 'w'],
    [1050, 620, 'p'],
    [500, 930, 'w'],
  ];
  const TUFTS: [number, number][] = [
    [100, 660],
    [310, 780],
    [20, 920],
    [760, 790],
    [1000, 880],
    [720, 380],
    [400, 420],
    [1060, 530],
  ];
</script>

<defs>
  <linearGradient id="{uid}-sky" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" class="sky-top" />
    <stop offset="1" class="sky-low" />
  </linearGradient>
  <linearGradient id="{uid}-grass" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" class="grass-far" />
    <stop offset="0.35" class="grass-mid" />
    <stop offset="1" class="grass-near" />
  </linearGradient>
</defs>

<rect x={-bleed} width={1080 + 2 * bleed} height="200" fill="url(#{uid}-sky)" />
<!-- the sun by day, the moon by night (the page puts a button over it) -->
<g class="day">
  {#each Array.from({ length: 12 }, (_, i) => i) as i (i)}
    <path
      d="M560 34V24"
      stroke="#fbbf24"
      stroke-width="5"
      stroke-linecap="round"
      transform="rotate({i * 30} 560 70)"
    />
  {/each}
  <circle cx="560" cy="70" r="26" fill="#fcd34d" stroke="#f59e0b" stroke-width="3" />
  <path
    d="M551 66a3 3 0 0 1 6 0M563 66a3 3 0 0 1 6 0M552 76Q560 83 568 76"
    stroke="#92400e"
    stroke-width="2.5"
    fill="none"
    stroke-linecap="round"
  />
  <circle cx="548" cy="75" r="3" fill="#fb923c" opacity="0.6" />
  <circle cx="572" cy="75" r="3" fill="#fb923c" opacity="0.6" />
</g>
<g class="clouds day">
  <g class:move={!still} class="cloud">
    <path d="M110 70a20 20 0 0 1 38-9a16 16 0 0 1 28 11H100a11 11 0 0 1 10-2Z" fill="#fff" />
  </g>
  <g class:move={!still} class="cloud slow">
    <path d="M800 50a18 18 0 0 1 34-7a14 14 0 0 1 25 9h-66a10 10 0 0 1 7-2Z" fill="#fff" />
  </g>
  <g class:move={!still} class="cloud">
    <path d="M330 110a14 14 0 0 1 26-6a11 11 0 0 1 19 7h-50a8 8 0 0 1 5-1Z" fill="#fff" />
  </g>
</g>

<!-- the land -->
<path d={landPath(bleed)} class="hill-far" />
<path
  d="M{-bleed} 166Q-200 150 0 170Q200 150 400 168Q620 150 800 166Q960 150 1080 162Q1300 150 {1080 +
    bleed} 168V1000H{-bleed}Z"
  fill="url(#{uid}-grass)"
/>

<!-- the forest edge, top right, and a few far trees on the hills -->
{#each CONIFERS as [x, y, k] (x)}
  <g transform="translate({x} {y}) scale({k})">
    <path d={CONIFER.trunk} class="trunk" />
    <path d={CONIFER.crown} class="pine" />
    <path d="M0 -96L-12 -72L0 -70Z" class="pine-light" />
  </g>
{/each}
{#each ROUND as [x, y, k] (x)}
  <g transform="translate({x} {y}) scale({k})">
    <path d="M-5 0V22H5V0Z" class="trunk" />
    <circle cx="0" cy="-26" r="34" class="oak" />
    <circle cx="-14" cy="-38" r="12" class="oak-light" />
  </g>
{/each}
<!-- a hedge along the forest edge, the round trees' feet in it -->
<path
  d="M730 304Q760 290 800 298Q850 288 900 300Q960 286 1020 298Q1080 288 1140 298Q1220 286 1300 300Q1400 288 1500 300V334H730Q716 320 730 304Z"
  class="bushes"
/>

<!-- the pond, top left -->
<g class="pond">
  <ellipse cx="180" cy="248" rx="160" ry="66" class="pond-rim" />
  <ellipse cx="180" cy="244" rx="148" ry="58" class="water-deep" />
  <ellipse cx="186" cy="238" rx="120" ry="42" class="water" />
  <g class:move={!still} class="ripples">
    <path d="M120 236q12 -8 24 0M220 256q14 -8 28 0M170 222q10 -6 20 0" class="ripple" />
  </g>
  <ellipse cx="110" cy="256" rx="18" ry="8" class="pad" />
  <ellipse cx="250" cy="232" rx="15" ry="7" class="pad" />
  <ellipse cx="210" cy="270" rx="12" ry="6" class="pad" />
  <circle cx="252" cy="228" r="5" fill="#f9a8d4" />
  <circle cx="252" cy="228" r="2" fill="#fde047" />
  <!-- reeds -->
  <path
    d="M24 270Q20 230 30 200M36 272Q36 236 44 214M50 274Q54 244 50 224"
    class="reed"
    stroke-width="4"
  />
  <ellipse cx="30" cy="204" rx="4" ry="10" class="cattail" />
  <ellipse cx="44" cy="216" rx="4" ry="10" class="cattail" />
  <!-- a duck paddling about -->
  <g transform="translate(176 256)">
    <g class="duck" class:move={!still}>
      <path
        d="M-20 -4Q-22 -18 -6 -16Q4 -16 10 -10Q18 -10 18 -4Q10 4 -10 4Q-20 4 -20 -4Z"
        fill="#f8fafc"
      />
      <path d="M-14 -10Q-4 -14 4 -8Q-4 -4 -14 -10Z" fill="#e2e8f0" />
      <circle cx="12" cy="-20" r="8" fill="#f8fafc" />
      <path d="M19 -21L28 -19L19 -16Z" fill="#f59e0b" />
      <circle cx="14" cy="-22" r="1.6" fill="#1e293b" />
      <path d="M-22 2Q0 8 20 2" stroke="#7cc0e4" stroke-width="3" fill="none" />
    </g>
  </g>
  <!-- a frog on the pad -->
  <g transform="translate(110 252)">
    <ellipse cx="0" cy="0" rx="10" ry="6" fill="#16a34a" />
    <circle cx="-5" cy="-5" r="3.5" fill="#16a34a" />
    <circle cx="5" cy="-5" r="3.5" fill="#16a34a" />
    <circle cx="-5" cy="-5.5" r="1.5" fill="#1e293b" />
    <circle cx="5" cy="-5.5" r="1.5" fill="#1e293b" />
  </g>
</g>

<!-- stepping stones between the places -->
{#each [...PATH, ...GATE, ...HOME, ...DOWN, ...TO_BEDS] as [x, y, r], i (i)}
  <ellipse cx={x} cy={y} rx="15" ry="9" transform="rotate({r} {x} {y})" class="stone" />
{/each}

<!-- the garden fence, bottom right, with its gate open toward the forest -->
<g class="fence">
  <path
    d="M710 676H812M908 676H{1080 + bleed}M710 706H812M908 706H{1080 + bleed}"
    class="rail"
    stroke-width="7"
  />
  {#each Array.from({ length: 16 + Math.ceil(bleed / 24) }, (_, i) => 714 + i * 24).filter((x) => x < 800 || x > 914) as x (x)}
    <path d="M{x} 728V658L{x + 7} 648L{x + 14} 658V728Z" class="picket" />
  {/each}
  <!-- the gate: two square posts, its leaf of pickets swung open on the left one's hinges -->
  {#each [856, 908] as x (x)}
    <rect x={x - 7} y="642" width="14" height="88" class="gate-post" />
    <rect x={x - 10} y="636" width="20" height="8" rx="2" class="gate-post" />
  {/each}
  <g class="gate">
    <path d="M847 729V663L843 655L839 666V732Z" class="picket" />
    <path d="M834 734V668L830 660L826 672V738Z" class="picket" />
    <path d="M821 740V674L817 665L813 677V743Z" class="picket" />
    <path d="M850 676L810 692M850 712L810 728" class="rail" stroke-width="6" />
    <path d="M850 712L810 692" class="rail" stroke-width="5" />
  </g>
</g>

{#each TUFTS as [x, y] (x)}
  <path
    d="M{x - 10} {y}L{x - 6} {y - 14}L{x - 2} {y - 4}L{x + 2} {y - 16}L{x + 5} {y - 4}L{x + 10} {y -
      12}L{x + 9} {y}Z"
    class="tuft"
  />
{/each}
{#each FLOWERS as [x, y, c] (x)}
  <g transform="translate({x} {y})">
    <path d="M0 0V-12" class="stem" stroke-width="2" />
    {#each [0, 72, 144, 216, 288] as a (a)}
      <ellipse cx="0" cy="-19" rx="3" ry="5" transform="rotate({a} 0 -14)" class="petal-{c}" />
    {/each}
    <circle cx="0" cy="-14" r="3" fill="#facc15" />
  </g>
{/each}

<style>
  .sky-top {
    stop-color: #a5dcf7;
  }
  .sky-low {
    stop-color: #e6f6ff;
  }
  .grass-far {
    stop-color: #b7df95;
  }
  .grass-mid {
    stop-color: #9fd27f;
  }
  .grass-near {
    stop-color: #86c46a;
  }
  .hill-far {
    fill: #a3d48a;
  }
  .trunk {
    fill: #6b4423;
  }
  .pine {
    fill: #2f6b3a;
  }
  .pine-light {
    fill: #3f8a4a;
  }
  .oak {
    fill: #3f8a34;
  }
  .oak-light {
    fill: #5aa845;
  }
  .bushes {
    fill: #4d8f3e;
  }
  .pond-rim {
    fill: #c8b88a;
  }
  .water-deep {
    fill: #5aa9d6;
  }
  .water {
    fill: #7cc0e4;
  }
  .ripple {
    stroke: #e0f2fe;
    stroke-width: 2.5;
    fill: none;
    stroke-linecap: round;
  }
  .pad {
    fill: #4ade80;
  }
  .reed {
    stroke: #3f6212;
    fill: none;
    stroke-linecap: round;
  }
  .cattail {
    fill: #78350f;
  }
  .stone {
    fill: #ecd9a8;
    stroke: #d4bf8a;
    stroke-width: 2;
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
  .gate-post {
    fill: #a16207;
    stroke: #7c4a0a;
    stroke-width: 2;
  }
  .tuft {
    fill: #5f9e45;
  }
  .stem {
    stroke: #3f6212;
  }
  .petal-w {
    fill: #fff;
  }
  .petal-y {
    fill: #fde047;
  }
  .petal-p {
    fill: #f9a8d4;
  }
  .night {
    display: none;
  }
  :global(body.evening) .day,
  :global(body.night) .day {
    display: none;
  }
  :global(body.evening) .sky-top,
  :global(body.night) .sky-top {
    stop-color: #171542;
  }
  :global(body.evening) .sky-low,
  :global(body.night) .sky-low {
    stop-color: #3b3480;
  }
  .cloud {
    transform-box: fill-box;
  }
  .cloud.move {
    animation: drift 40s ease-in-out infinite alternate;
  }
  .cloud.slow.move {
    animation-duration: 64s;
  }
  @keyframes drift {
    to {
      transform: translateX(36px);
    }
  }
  .duck {
    transform-box: fill-box;
    transform-origin: 50% 100%;
  }
  .duck.move {
    animation: paddle 5s ease-in-out infinite;
  }
  @keyframes paddle {
    0%,
    100% {
      transform: translate(0, 0) rotate(0deg);
    }
    50% {
      transform: translate(14px, 1px) rotate(-3deg);
    }
  }
  .ripples.move {
    animation: ripple 3.6s ease-in-out infinite;
  }
  @keyframes ripple {
    0%,
    100% {
      transform: translateX(0);
      opacity: 1;
    }
    50% {
      transform: translateX(6px);
      opacity: 0.5;
    }
  }
</style>
