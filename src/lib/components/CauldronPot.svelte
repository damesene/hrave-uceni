<script lang="ts">
  interface Props {
    liquidColor: string;
    phase: 'intro' | 'playing' | 'brewing' | 'feedback' | 'done';
    kind: 'perfect' | 'weak' | 'explosion';
    dropEmoji?: string | null;
    dropKey?: number;
    floatingEmojis?: (string | null)[];
  }
  let {
    liquidColor,
    phase,
    kind,
    dropEmoji = null,
    dropKey = 0,
    floatingEmojis = [],
  }: Props = $props();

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

<div class="wrap">
  <!-- Bubbles rising above the cauldron -->
  <div class="rise-area">
    <span class="rise-bubble rb1" style="background-color: {liquidColor}"></span>
    <span class="rise-bubble rb2" style="background-color: {liquidColor}"></span>
    <span class="rise-bubble rb3" style="background-color: {liquidColor}"></span>
  </div>

  <div
    class="cauldron"
    class:c-brewing={phase === 'brewing'}
    class:c-perfect={phase === 'feedback' && kind === 'perfect'}
    class:c-explode={phase === 'feedback' && kind === 'explosion'}
  >
    <!-- Magical sparkles floating around the cauldron -->
    <span class="sparkle sp1">✦</span>
    <span class="sparkle sp2">✦</span>
    <span class="sparkle sp3">⋆</span>
    <span class="sparkle sp4">✦</span>

    <!-- Top opening with liquid -->
    <div class="opening">
      <div class="liquid" style="background-color: {liquidColor}">
        <!-- Floating ingredient emojis (positions reserved by recipe index, not order added) -->
        {#each floatingEmojis as emoji, i (i)}
          {#if emoji}
            {@const pos = getFloatPos(i, floatingEmojis.length)}
            <div
              class="float-emoji"
              style="left:{pos.x}%; top:{pos.y}%; animation-delay:{i * 0.4}s"
            >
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
      <!-- Drop animation overlay -->
      {#key dropKey}
        {#if dropEmoji}
          <div class="drop-emoji">{dropEmoji}</div>
          <div class="drop-splash"></div>
        {/if}
      {/key}
    </div>

    <!-- Bulbous body of the cauldron -->
    <div class="belly"></div>

    <!-- Liquid drip running over the rim — sibling of belly so it can overlap rim -->
    <div class="drip" style="background-color: {liquidColor}"></div>

    <!-- Stylized cartoon flames at the bottom -->
    <div class="fire">
      <div class="flame f1"><div class="inner"></div></div>
      <div class="flame f2"><div class="inner"></div></div>
      <div class="flame f3"><div class="inner"></div></div>
    </div>
  </div>
</div>

<style>
  .wrap {
    display: flex;
    flex-direction: column;
    align-items: center;
    position: relative;
  }

  /* Rising bubbles — emerge from inside the cauldron, overlap the rim, rise above */
  .rise-area {
    width: 80px;
    height: 32px;
    position: relative;
    margin-bottom: -2px;
    z-index: 10;
    pointer-events: none;
  }
  .rise-bubble {
    position: absolute;
    border-radius: 50%;
    opacity: 0;
    animation: bubbleRise 2.4s ease-in infinite;
    box-shadow:
      inset -2px -2px 4px rgba(0, 0, 0, 0.2),
      inset 2px 2px 4px rgba(255, 255, 255, 0.4);
  }
  .rb1 {
    left: 14px;
    bottom: 0;
    width: 10px;
    height: 10px;
    animation-delay: 0s;
  }
  .rb2 {
    left: 36px;
    bottom: 0;
    width: 14px;
    height: 14px;
    animation-delay: 0.7s;
  }
  .rb3 {
    left: 58px;
    bottom: 0;
    width: 8px;
    height: 8px;
    animation-delay: 1.4s;
  }
  @keyframes bubbleRise {
    0% {
      opacity: 0;
      transform: translateY(38px) scale(0.5);
    }
    20% {
      opacity: 0.55;
      transform: translateY(18px) scale(1);
    }
    55% {
      opacity: 0.5;
      transform: translateY(-5px) scale(1.05);
    }
    100% {
      opacity: 0;
      transform: translateY(-26px) scale(1.1);
    }
  }

  /* Whole cauldron animates together */
  .cauldron {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    width: 240px;
    animation: cauldronBob 3.2s ease-in-out infinite;
    filter: drop-shadow(0 18px 28px rgba(0, 0, 0, 0.5));
  }
  @keyframes cauldronBob {
    0%,
    100% {
      transform: translateY(0);
    }
    50% {
      transform: translateY(-4px);
    }
  }

  /* Magical sparkles */
  .sparkle {
    position: absolute;
    pointer-events: none;
    animation: sparkleFloat 3s ease-in-out infinite;
    font-style: normal;
    z-index: 4;
  }
  .sp1 {
    color: #a78bfa;
    top: 12%;
    left: -6px;
    font-size: 1.1rem;
    animation-delay: 0s;
  }
  .sp2 {
    color: #34d399;
    top: 38%;
    right: -8px;
    font-size: 0.95rem;
    animation-delay: 1.1s;
  }
  .sp3 {
    color: #c4b5fd;
    top: -4%;
    right: 30%;
    font-size: 0.85rem;
    animation-delay: 2s;
  }
  .sp4 {
    color: #6ee7b7;
    top: 52%;
    left: -4px;
    font-size: 0.85rem;
    animation-delay: 0.5s;
  }
  @keyframes sparkleFloat {
    0%,
    100% {
      opacity: 0;
      transform: translateY(0) scale(0.5) rotate(0deg);
    }
    35% {
      opacity: 1;
      transform: translateY(-6px) scale(1) rotate(135deg);
    }
    65% {
      opacity: 0.5;
      transform: translateY(-9px) scale(0.8) rotate(260deg);
    }
  }

  /* Opening — top-down view into cauldron, dark rim (border instead of outer shadow ring) */
  .opening {
    width: 208px;
    height: 56px;
    border-radius: 50%;
    border: 6px solid #050309;
    box-sizing: content-box;
    background: radial-gradient(ellipse at 38% 30%, #2a2740 0%, #14121e 50%, #06060c 100%);
    position: relative;
    margin-bottom: -32px;
    box-shadow:
      inset 0 -8px 22px rgba(0, 0, 0, 0.75),
      inset 0 3px 6px rgba(255, 255, 255, 0.06),
      0 0 22px rgba(167, 139, 250, 0.18),
      0 0 8px rgba(34, 197, 94, 0.12);
    transition: box-shadow 0.3s;
    z-index: 3;
  }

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

  /* Bulbous body — flat top so it cradles the rim, deep round bottom */
  .belly {
    width: 220px;
    height: 130px;
    background:
      radial-gradient(ellipse at 28% 24%, rgba(255, 255, 255, 0.06) 0%, transparent 45%),
      linear-gradient(170deg, #1f1c2c 0%, #0c0b14 50%, #050308 100%);
    border-radius: 8px 8px 50% 50% / 4px 4px 65% 65%;
    margin-top: 0;
    position: relative;
    box-shadow:
      inset 6px -8px 22px rgba(0, 0, 0, 0.6),
      inset -4px 4px 12px rgba(255, 255, 255, 0.03);
  }

  /* Liquid drip running over the right side of the cauldron — overlaps the rim */
  .drip {
    position: absolute;
    top: 42px;
    right: 18%;
    width: 9px;
    height: 38px;
    border-radius: 4px 4px 50% 50% / 4px 4px 70% 70%;
    transition: background-color 1.2s ease;
    z-index: 6;
    box-shadow: inset 1px 0 2px rgba(255, 255, 255, 0.18);
  }
  .drip::after {
    content: '';
    position: absolute;
    bottom: -10px;
    left: 50%;
    transform: translateX(-50%);
    width: 14px;
    height: 18px;
    background: inherit;
    border-radius: 50%;
    box-shadow: inset 1px 1px 3px rgba(255, 255, 255, 0.2);
  }

  /* Stylized cartoon flames at the bottom — lick up over the cauldron */
  .fire {
    position: relative;
    width: 200px;
    height: 56px;
    margin-top: -52px;
    z-index: 5;
  }
  .flame {
    position: absolute;
    bottom: 0;
    transform-origin: 50% 100%;
  }
  .flame .inner {
    width: 100%;
    height: 100%;
    position: relative;
    background: linear-gradient(to top, #b91c1c 0%, #ea580c 30%, #f97316 55%, #fbbf24 90%);
    border-radius: 50% 50% 35% 35% / 90% 90% 12% 12%;
    transform-origin: 50% 100%;
    animation: flameFlicker 1.4s ease-in-out infinite;
    filter: blur(0.4px);
  }
  .flame .inner::before {
    content: '';
    position: absolute;
    inset: 18% 26% 22% 26%;
    background: linear-gradient(to top, #fbbf24 0%, #fef3c7 60%, transparent 100%);
    border-radius: 50% 50% 30% 30% / 90% 90% 12% 12%;
  }

  .f1 {
    left: 14%;
    width: 40px;
    height: 50px;
    transform: rotate(-4deg);
  }
  .f1 .inner {
    animation-delay: 0s;
  }

  .f2 {
    left: 36%;
    width: 52px;
    height: 64px;
    transform: rotate(1deg);
  }
  .f2 .inner {
    animation-delay: 0.5s;
  }

  .f3 {
    left: 60%;
    width: 40px;
    height: 48px;
    transform: rotate(3deg);
  }
  .f3 .inner {
    animation-delay: 0.3s;
  }

  @keyframes flameFlicker {
    0%,
    100% {
      transform: scaleY(1) skewX(0);
    }
    25% {
      transform: scaleY(1.08) scaleX(0.95) skewX(-2deg);
    }
    50% {
      transform: scaleY(0.94) scaleX(1.04) skewX(2deg);
    }
    75% {
      transform: scaleY(1.05) scaleX(0.97) skewX(-1deg);
    }
  }

  /* Phase animations — transform the whole cauldron */
  .cauldron.c-brewing {
    animation: cauldronBrew 0.5s ease-in-out forwards;
  }
  @keyframes cauldronBrew {
    0% {
      transform: scale(1);
    }
    35% {
      transform: scale(1.06) rotate(-2deg);
    }
    65% {
      transform: scale(1.04) rotate(1.5deg);
    }
    100% {
      transform: scale(1.03);
    }
  }
  .cauldron.c-perfect {
    animation: cauldronPerfect 1.5s ease-out forwards;
  }
  @keyframes cauldronPerfect {
    0% {
      transform: scale(1.03);
    }
    20% {
      transform: scale(1.18) rotate(-5deg);
    }
    45% {
      transform: scale(1.1) rotate(3.5deg);
    }
    70% {
      transform: scale(1.05) rotate(-1deg);
    }
    100% {
      transform: scale(1) rotate(0);
    }
  }
  .cauldron.c-explode {
    animation: cauldronExplode 0.7s ease-out forwards;
  }
  @keyframes cauldronExplode {
    0%,
    100% {
      transform: translateX(0) rotate(0);
    }
    15% {
      transform: translateX(-11px) rotate(-7deg);
    }
    30% {
      transform: translateX(11px) rotate(7deg);
    }
    50% {
      transform: translateX(-7px) rotate(-4deg);
    }
    70% {
      transform: translateX(7px) rotate(4deg);
    }
    85% {
      transform: translateX(-2px);
    }
  }

  /* Phase glows on the opening */
  .cauldron.c-brewing .opening {
    box-shadow:
      0 0 0 7px #050309,
      inset 0 -8px 22px rgba(0, 0, 0, 0.75),
      0 0 36px rgba(167, 139, 250, 0.9),
      0 0 14px rgba(167, 139, 250, 0.55);
  }
  .cauldron.c-perfect .opening {
    box-shadow:
      0 0 0 7px #050309,
      inset 0 -8px 22px rgba(0, 0, 0, 0.75),
      0 0 48px rgba(251, 191, 36, 1),
      0 0 18px rgba(251, 191, 36, 0.7);
  }
  .cauldron.c-explode .opening {
    box-shadow:
      0 0 0 7px #050309,
      inset 0 -8px 22px rgba(0, 0, 0, 0.75),
      0 0 36px rgba(239, 68, 68, 0.95);
  }

  /* Ingredient drop animation */
  .drop-emoji {
    position: absolute;
    left: 50%;
    top: 50%;
    font-size: 2.4rem;
    pointer-events: none;
    z-index: 10;
    animation: emojiDrop 0.52s ease-in forwards;
  }
  @keyframes emojiDrop {
    0% {
      transform: translate(-50%, -95px) scale(1.5);
      opacity: 1;
    }
    55% {
      transform: translate(-50%, -10px) scale(1.05);
      opacity: 1;
    }
    78% {
      transform: translate(-50%, 0px) scale(0.5);
      opacity: 0.65;
    }
    100% {
      transform: translate(-50%, 8px) scale(0);
      opacity: 0;
    }
  }
  .drop-splash {
    position: absolute;
    left: 50%;
    top: 50%;
    width: 6px;
    height: 4px;
    border-radius: 50%;
    border: 2.5px solid rgba(255, 255, 255, 0.85);
    pointer-events: none;
    z-index: 9;
    opacity: 0;
    animation: splashRipple 0.38s ease-out 0.3s forwards;
  }
  @keyframes splashRipple {
    0% {
      transform: translate(-50%, -50%) scale(0);
      opacity: 0.9;
    }
    100% {
      transform: translate(-50%, -50%) scale(20);
      opacity: 0;
    }
  }

  @media (max-width: 500px) {
    .cauldron {
      width: 210px;
    }
    .opening {
      width: 174px;
      height: 50px;
    }
    .belly {
      width: 192px;
      height: 116px;
    }
    .fire {
      width: 175px;
      height: 50px;
      margin-top: -48px;
    }
    .f1 {
      width: 36px;
      height: 44px;
    }
    .f2 {
      width: 46px;
      height: 56px;
    }
    .f3 {
      width: 36px;
      height: 42px;
    }
    .drip {
      top: 36px;
      height: 32px;
    }
    .float-emoji {
      font-size: 1.15rem;
    }
  }
</style>
