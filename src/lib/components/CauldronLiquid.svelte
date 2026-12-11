<script lang="ts">
  interface Props {
    color: string;
    /** One slot per recipe ingredient; null while it is not in the pot. */
    floatingEmojis: (string | null)[];
  }
  let { color, floatingEmojis }: Props = $props();

  const BUBBLES = [
    { x: 22, y: 38, size: 8, delay: 0.0, dur: 1.8 },
    { x: 58, y: 52, size: 6, delay: 0.7, dur: 1.4 },
    { x: 42, y: 22, size: 10, delay: 1.2, dur: 2.0 },
    { x: 72, y: 40, size: 7, delay: 0.4, dur: 1.6 },
    { x: 32, y: 68, size: 9, delay: 1.0, dur: 1.5 },
    { x: 62, y: 72, size: 5, delay: 1.6, dur: 1.9 },
  ];

  // Predefined positions for floating emojis on the liquid surface.
  // Designed so any subset of N-1 positions (one missing) doesn't overlap.
  const FLOAT_POSITIONS: Record<number, { x: number; y: number }[]> = {
    1: [{ x: 50, y: 50 }],
    2: [
      { x: 32, y: 48 },
      { x: 68, y: 52 },
    ],
    3: [
      { x: 22, y: 48 },
      { x: 50, y: 60 },
      { x: 78, y: 42 },
    ],
    4: [
      { x: 20, y: 48 },
      { x: 42, y: 32 },
      { x: 62, y: 62 },
      { x: 82, y: 42 },
    ],
  };

  function getFloatPos(i: number, n: number) {
    return FLOAT_POSITIONS[n]?.[i] ?? { x: 50, y: 50 };
  }
</script>

<div class="liquid" style="background-color: {color}">
  <!-- Floating ingredient emojis (positions reserved by recipe index, not order added) -->
  {#each floatingEmojis as emoji, i (i)}
    {#if emoji}
      {@const pos = getFloatPos(i, floatingEmojis.length)}
      <div class="float-emoji" style="left:{pos.x}%; top:{pos.y}%; animation-delay:{i * 0.4}s">
        {emoji}
      </div>
    {/if}
  {/each}
  <!-- Surface bubbles -->
  {#each BUBBLES as b, i (i)}
    <div
      class="bubble"
      style="left:{b.x}%;top:{b.y}%;width:{b.size}px;height:{b.size}px;animation-delay:{b.delay}s;animation-duration:{b.dur}s"
    ></div>
  {/each}
  <div class="sheen"></div>
</div>

<style>
  /* Liquid surface */
  .liquid {
    position: absolute;
    top: 8px;
    left: 10px;
    right: 10px;
    bottom: 8px;
    border-radius: 50%;
    transition: background-color 1.2s ease;
    overflow: hidden;
  }
  .sheen {
    position: absolute;
    top: 10%;
    left: 12%;
    width: 38%;
    height: 32%;
    background: radial-gradient(ellipse, rgba(255, 255, 255, 0.32) 0%, transparent 70%);
    border-radius: 50%;
    pointer-events: none;
    z-index: 1;
  }

  /* Floating emojis on the liquid surface */
  .float-emoji {
    position: absolute;
    font-size: 1.3rem;
    transform: translate(-50%, -50%);
    animation:
      floatAppear 0.4s ease-out,
      floatBob 2.8s ease-in-out 0.4s infinite;
    filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.4));
    pointer-events: none;
    z-index: 2;
  }
  @keyframes floatAppear {
    0% {
      opacity: 0;
      transform: translate(-50%, -30%) scale(0.6);
    }
    100% {
      opacity: 1;
      transform: translate(-50%, -50%) scale(1);
    }
  }
  @keyframes floatBob {
    0%,
    100% {
      transform: translate(-50%, -50%) rotate(-4deg);
    }
    50% {
      transform: translate(-50%, -55%) rotate(4deg);
    }
  }

  /* Surface bubbles */
  .bubble {
    position: absolute;
    background: rgba(255, 255, 255, 0.5);
    border-radius: 50%;
    animation-name: bubblePop;
    animation-timing-function: ease-out;
    animation-iteration-count: infinite;
  }
  @keyframes bubblePop {
    0% {
      transform: scale(0);
      opacity: 0;
    }
    25% {
      transform: scale(1);
      opacity: 0.6;
    }
    75% {
      transform: scale(1.25);
      opacity: 0.25;
    }
    100% {
      transform: scale(0);
      opacity: 0;
    }
  }

  @media (max-width: 500px) {
    .float-emoji {
      font-size: 1.15rem;
    }
  }
</style>
