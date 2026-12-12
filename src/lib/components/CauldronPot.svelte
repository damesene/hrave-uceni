<script lang="ts">
  import type { BrewKind, CauldronPhase } from '#lib/games/math/cauldron.js';
  import CauldronDrop from './CauldronDrop.svelte';
  import CauldronFire from './CauldronFire.svelte';
  import CauldronLiquid from './CauldronLiquid.svelte';
  import CauldronRisingBubbles from './CauldronRisingBubbles.svelte';

  interface Props {
    liquidColor: string;
    phase: CauldronPhase;
    kind: BrewKind;
    dropEmoji?: string | null;
    /** A new key drops `dropEmoji` again. */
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
</script>

<div class="wrap">
  <!-- Bubbles rising above the cauldron -->
  <CauldronRisingBubbles color={liquidColor} />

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
      <CauldronLiquid color={liquidColor} {floatingEmojis} />
      {#key dropKey}
        {#if dropEmoji}
          <CauldronDrop emoji={dropEmoji} />
        {/if}
      {/key}
    </div>

    <!-- Bulbous body of the cauldron -->
    <div class="belly"></div>

    <!-- Liquid drip running over the rim: sibling of belly so it can overlap rim -->
    <div class="drip" style="background-color: {liquidColor}"></div>

    <CauldronFire />
  </div>
</div>

<style>
  .wrap {
    display: flex;
    flex-direction: column;
    align-items: center;
    position: relative;
  }
  /*
   * Phones: a small pot beside the recipe (CauldronGame; zoom shrinks its
   * layout box too), so the weighing, the spoons and the brew button fit
   * 360 × 740 without scrolling (e2e).
   */
  @media (max-width: 600px) {
    .wrap {
      zoom: 0.42;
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

  /* Opening: top-down view into cauldron, dark rim (border instead of outer shadow ring) */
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

  /* Bulbous body: flat top so it cradles the rim, deep round bottom */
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

  /* Liquid drip running over the right side of the cauldron, overlaps the rim */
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

  /* Phase animations: transform the whole cauldron */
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
    .drip {
      top: 36px;
      height: 32px;
    }
  }
</style>
