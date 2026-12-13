<script lang="ts">
  import type { SubjectId } from '#lib/curriculum/types.js';
  import { hueFilter } from '#lib/nest/colors.js';
  import HueFilters from '#lib/nest/art/HueFilters.svelte';
  import type { Reaction } from '#lib/data/scoring.js';
  import {
    owlOutfit,
    SLOTS,
    WING_ANGLES,
    type Layer,
    type OwlAnimation,
    type OwlProp,
    type Pose,
  } from '#lib/owl/owl.js';

  /**
   * The owl guide (the landing owl's body), rigged for animation: every part is
   * its own group (`owl-body`, `owl-feet`, `owl-wing-l/r`, `owl-head` with
   * `owl-tufts`, `owl-eye-l/r` and their `owl-pupil` and `owl-lid`, `owl-beak`),
   * each turning around its own joint (CSS below), so a part moves with CSS
   * alone. Its pose and props come from data (src/lib/owl/owl.ts): a subject's
   * props on the menus, a medal's face on the done screen. Animations are
   * classes on the root; reduced motion ends them where they started (global.css),
   * so the drawn pose never depends on motion. Decorative (aria-hidden).
   */
  interface Props {
    subject?: SubjectId;
    reaction?: Reaction;
    /** The menu owl: beside the grid on wide screens, a small one above it on phones. */
    menu?: boolean;
    /** What the owl wears from the nest (each takes its slot). */
    worn?: readonly OwlProp[];
    /** Pose changes on top of the outfit's (the nest: eating). */
    mood?: Partial<Pose>;
    /** A trick or the eating animation, played once on top of the pose's. */
    play?: OwlAnimation | null;
  }

  let { subject, reaction, menu = false, worn, mood, play = null }: Props = $props();

  const outfit = $derived(owlOutfit({ subject, reaction, worn }));
  const pose = $derived({ ...outfit.pose, ...mood });
  const animations = $derived(play ? [...pose.animations, play] : pose.animations);
  const [lx, ly] = $derived(pose.look);
  const name = $derived(reaction ?? subject ?? 'plain');
  const inLayer = (layer: Layer) => outfit.props.filter((p) => SLOTS[p.slot].layer === layer);
  /** Ids of the recolouring filters, unique on the page. */
  const uid = $props.id();
  const recoloured = $derived(outfit.props.some((p) => p.hue));

  // The done screen crops to the owl and its sparkles; elsewhere there is room for the bubble.
  const viewBox = $derived(reaction ? '-12 22 224 172' : '-20 0 240 222');

  const WING_L = 'M58 120 Q48 145 62 170 Q65 155 68 135';
  const WING_R = 'M142 120 Q152 145 138 170 Q135 155 132 135';
</script>

{#snippet slotted(layer: Layer)}
  {#each inLayer(layer) as { slot, prop: Prop, args, hue } (slot)}
    <g
      class="owl-slot"
      data-slot={slot}
      data-hue={hue || undefined}
      transform="translate({SLOTS[slot].x} {SLOTS[slot].y})"
    >
      <g filter={hueFilter(uid, hue ?? 0)}><Prop {...args} /></g>
    </g>
  {/each}
{/snippet}

{#snippet wing(side: 'l' | 'r')}
  {@const angle = WING_ANGLES[pose.wings[side === 'l' ? 0 : 1]]}
  <!-- The pose turns the outer group, an animation (wave) the inner one. -->
  <g
    class="owl-wing owl-wing-{side}"
    data-wing={pose.wings[side === 'l' ? 0 : 1]}
    style:transform="rotate({side === 'l' ? angle : -angle}deg)"
  >
    <g class="owl-wing-move">
      <path
        d={side === 'l' ? WING_L : WING_R}
        fill={angle ? '#A36B2C' : '#A0682A'}
        opacity={angle ? 1 : 0.8}
      />
    </g>
  </g>
{/snippet}

{#snippet eye(side: 'l' | 'r', cx: number)}
  <g class="owl-eye owl-eye-{side}">
    {#if pose.eyes === 'smile'}
      <path
        d="M{cx - 10} 94Q{cx} 81 {cx + 10} 94"
        fill="none"
        stroke="#5b3a1a"
        stroke-width="4.5"
        stroke-linecap="round"
      />
    {:else}
      <circle {cx} cy="90" r="12" fill="white" stroke="#A0682A" stroke-width="1.5" />
      <g class="owl-pupil" transform="translate({lx} {ly})">
        <circle cx={cx - lx * 0.3} cy={90 - ly * 0.3} r="8" fill="#E8A435" />
        <circle {cx} cy="90" r="4.5" fill="#1a1a2e" />
        <circle cx={cx - 2 - lx * 0.5} cy={87 - ly * 0.5} r="2" fill="white" opacity="0.9" />
        <circle cx={cx + 3 - lx * 0.5} cy={93 - ly * 0.5} r="1" fill="white" opacity="0.8" />
      </g>
      {#if pose.eyes === 'half'}
        <path d="M{cx - 14} 95Q{cx} 86 {cx + 14} 95L{cx + 14} 104L{cx - 14} 104Z" fill="#F5E6C8" />
        <path
          d="M{cx - 11.5} 94Q{cx} 87.5 {cx + 11.5} 94"
          fill="none"
          stroke="#A0682A"
          stroke-width="1.8"
          stroke-linecap="round"
        />
      {/if}
      <!-- The lid: open (scaled to nothing at the top) unless a blink closes it for a moment. -->
      <g class="owl-lid">
        <circle {cx} cy="90" r="13" fill="#C4873B" />
        <path
          d="M{cx - 10} 91Q{cx} 96 {cx + 10} 91"
          fill="none"
          stroke="#5b3a1a"
          stroke-width="2.5"
          stroke-linecap="round"
        />
      </g>
    {/if}
  </g>
{/snippet}

<div
  class="owl-guide"
  class:menu
  data-testid="owl-guide"
  data-owl={name}
  data-eyes={pose.eyes}
  data-mouth={pose.mouth}
  data-play={play}
>
  <svg
    {viewBox}
    class="owl {animations.map((a) => `anim-${a}`).join(' ')}"
    aria-hidden="true"
    focusable="false"
  >
    {#if recoloured}<HueFilters {uid} />{/if}
    <g class="owl-all">
      {@render slotted('behind')}

      <g class="owl-body">
        <ellipse cx="100" cy="140" rx="42" ry="45" fill="#C4873B" />
        <ellipse cx="100" cy="150" rx="28" ry="30" fill="#F5DEB3" />
        <path
          d="M85 138 Q100 142 115 138M82 148 Q100 153 118 148M84 158 Q100 163 116 158"
          stroke="#D4B896"
          stroke-width="1"
          fill="none"
          opacity="0.6"
        />
      </g>
      <g class="owl-feet">
        <path
          d="M82 180 L75 187 M82 180 L82 189 M82 180 L89 187M118 180 L111 187 M118 180 L118 189 M118 180 L125 187"
          stroke="#E8A435"
          stroke-width="3"
          fill="none"
          stroke-linecap="round"
        />
      </g>

      {@render slotted('hand')}
      {@render wing('l')}
      {@render wing('r')}

      <g class="owl-head">
        <ellipse cx="100" cy="90" rx="40" ry="35" fill="#C4873B" />
        <g class="owl-tufts">
          <path d="M65 65 L72 55 L78 70" fill="#A0682A" />
          <path d="M135 65 L128 55 L122 70" fill="#A0682A" />
        </g>
        <circle cx="80" cy="90" r="18" fill="#F5E6C8" />
        <circle cx="120" cy="90" r="18" fill="#F5E6C8" />
        {@render eye('l', 80)}
        {@render eye('r', 120)}
        {#if pose.blush}
          <g class="owl-blush">
            <ellipse cx="64" cy="104" rx="6" ry="3.4" fill="#f9a8d4" opacity="0.65" />
            <ellipse cx="136" cy="104" rx="6" ry="3.4" fill="#f9a8d4" opacity="0.65" />
          </g>
        {/if}
        <g class="owl-beak">
          {#if pose.mouth === 'open'}
            <path d="M95 104Q100 116 105 104Z" fill="#D4942A" />
            <ellipse cx="100" cy="107.5" rx="2.6" ry="1.8" fill="#f87171" />
            <path
              d="M94 99L106 99L100 106Z"
              fill="#E8A435"
              stroke="#D4942A"
              stroke-width="1"
              stroke-linejoin="round"
            />
          {:else}
            <path
              d="M95 100 L100 112 L105 100"
              fill="#E8A435"
              stroke="#D4942A"
              stroke-width="1"
              stroke-linejoin="round"
            />
          {/if}
        </g>
      </g>

      {@render slotted('front')}
    </g>
  </svg>
</div>

<style>
  .owl-guide {
    display: flex;
    justify-content: center;
    pointer-events: none;
  }

  .owl {
    display: block;
    width: 100%;
    height: auto;
    overflow: visible;
    filter: drop-shadow(0 4px 12px rgba(0, 0, 0, 0.15));
  }

  /*
   * The rig: every part turns around its own joint, in the owl's units
   * (transform-box: view-box), so CSS alone can move it.
   */
  .owl :global(g) {
    transform-box: view-box;
  }
  .owl-all {
    transform-origin: 100px 190px;
  }
  .owl-wing-l,
  .owl-wing-l .owl-wing-move {
    transform-origin: 64px 124px;
  }
  .owl-wing-r,
  .owl-wing-r .owl-wing-move {
    transform-origin: 136px 124px;
  }
  .owl-head {
    transform-origin: 100px 122px;
  }
  /*
   * The lid: not drawn at all while the eye is open (hidden, not only scaled to
   * nothing), so no left-over frame of a blink or a wink can cover the eye. Its
   * animations switch it visible while it closes; they also animate visibility,
   * so they run on the main thread with the rest of the page.
   */
  .owl-lid {
    transform-origin: 100px 77px;
    transform: scaleY(0);
    visibility: hidden;
  }
  .owl-beak {
    transform-origin: 100px 100px;
  }

  /*
   * Animations, switched on by classes on the svg (the pose's `animations`).
   * Each ends where it starts, so reduced motion (which ends every animation at
   * once, global.css) leaves the owl exactly as posed.
   */
  .anim-bob .owl-all {
    animation: owlBob 3.2s ease-in-out infinite;
  }
  .anim-blink .owl-lid {
    animation: owlBlink 5.5s ease-in-out 1.2s infinite;
  }
  .anim-wave .owl-wing-l .owl-wing-move {
    animation: owlWaveL 0.5s ease-in-out 4 alternate;
  }
  .anim-wave .owl-wing-r .owl-wing-move {
    animation: owlWaveR 0.5s ease-in-out 4 alternate;
  }

  /*
   * The nest's tricks (each a 1.8s show, TRICK_MS in src/lib/nest/tricks.ts)
   * and eating, played once (a new run remounts the owl). They come after bob,
   * so a trick on the whole owl replaces the bob while it plays.
   */
  /*
   * Hop and flap: only in a trick's show (its pose's animations,
   * src/lib/nest/tricks.ts), over the trick's own motion. Mávání is the wave
   * (also the done screen's and the landing owl's) with both.
   */
  .anim-hop .owl-all {
    animation: owlHop 0.6s ease-in-out 3;
  }
  .anim-flap .owl-wing-l .owl-wing-move {
    animation: owlFlapL 0.3s ease-in-out 6;
  }
  .anim-flap .owl-wing-r .owl-wing-move {
    animation: owlFlapR 0.3s ease-in-out 6;
  }
  /* Mrknutí: the head tilts, the right eye winks twice, a little bounce. */
  .anim-wink .owl-eye-r .owl-lid {
    animation: owlWink 0.9s ease-in-out 2;
  }
  /* A wink on a blinking owl: the eye blinks on after it (the later animation wins while it plays). */
  .anim-blink.anim-wink .owl-eye-r .owl-lid {
    animation:
      owlBlink 5.5s ease-in-out 1.2s infinite,
      owlWink 0.9s ease-in-out 2;
  }
  .anim-wink .owl-head {
    animation: owlTilt 1.8s ease-in-out 1;
  }
  .anim-wink .owl-all {
    animation: owlBounce 0.9s ease-in-out 2;
  }
  /* Tanec: rocking jumps side to side (the show adds flapping). */
  .anim-dance .owl-all {
    animation: owlDance 0.6s ease-in-out 3;
  }
  /* Otočka: a jump with two turns on the spot (the show adds flapping). */
  .anim-spin .owl-all {
    animation: owlSpin 1.8s ease-in-out 1;
  }
  /* Hú hú: the head stretches up with each call, the body puffs. */
  .anim-hoot .owl-head {
    animation: owlHoot 0.45s ease-in-out 4;
  }
  .anim-hoot .owl-beak {
    animation: owlBeak 0.45s ease-in-out 4;
  }
  .anim-hoot .owl-all {
    animation: owlPuff 0.9s ease-in-out 2;
  }
  .anim-eat .owl-head {
    animation: owlEat 0.5s ease-in-out 3;
  }

  @keyframes owlWink {
    0%,
    100% {
      transform: scaleY(0);
      visibility: hidden;
    }
    30%,
    70% {
      transform: scaleY(1);
      visibility: visible;
    }
  }
  @keyframes owlHop {
    0%,
    100% {
      transform: translateY(0) scale(1, 1);
    }
    15% {
      transform: translateY(0) scale(1.08, 0.9);
    }
    50% {
      transform: translateY(-26px) scale(0.96, 1.06);
    }
    85% {
      transform: translateY(0) scale(1.06, 0.94);
    }
  }
  @keyframes owlFlapL {
    0%,
    100% {
      transform: rotate(0);
    }
    50% {
      transform: rotate(-60deg);
    }
  }
  @keyframes owlFlapR {
    0%,
    100% {
      transform: rotate(0);
    }
    50% {
      transform: rotate(60deg);
    }
  }
  @keyframes owlTilt {
    0%,
    100% {
      transform: rotate(0);
    }
    20%,
    80% {
      transform: rotate(-14deg);
    }
  }
  @keyframes owlBounce {
    0%,
    100% {
      transform: translateY(0);
    }
    40% {
      transform: translateY(-12px);
    }
  }
  @keyframes owlDance {
    0%,
    100% {
      transform: rotate(0) translateY(0);
    }
    25% {
      transform: rotate(-16deg) translate(-10px, -18px);
    }
    50% {
      transform: rotate(0) translateY(0);
    }
    75% {
      transform: rotate(16deg) translate(10px, -18px);
    }
  }
  /* A jump with two turns on the spot: narrows to its edge, shows its other side, and back. */
  @keyframes owlSpin {
    0%,
    100% {
      transform: translateY(0) scaleX(1);
    }
    12.5%,
    37.5%,
    62.5%,
    87.5% {
      transform: translateY(-24px) scaleX(0.05);
    }
    25%,
    75% {
      transform: translateY(-30px) scaleX(-1);
    }
    50% {
      transform: translateY(-32px) scaleX(1);
    }
  }
  @keyframes owlHoot {
    0%,
    100% {
      transform: translateY(0);
    }
    50% {
      transform: translateY(-12px) rotate(-5deg);
    }
  }
  @keyframes owlBeak {
    0%,
    100% {
      transform: scale(1);
    }
    50% {
      transform: scale(1.5);
    }
  }
  @keyframes owlPuff {
    0%,
    100% {
      transform: scale(1);
    }
    50% {
      transform: scale(1.1, 1.06);
    }
  }
  @keyframes owlEat {
    0%,
    100% {
      transform: rotate(0) translateY(0);
    }
    50% {
      transform: rotate(5deg) translateY(4px);
    }
  }

  @keyframes owlBob {
    0%,
    100% {
      transform: translateY(0);
    }
    50% {
      transform: translateY(-3px);
    }
  }
  @keyframes owlBlink {
    0%,
    94%,
    100% {
      transform: scaleY(0);
      visibility: hidden;
    }
    97% {
      transform: scaleY(1);
      visibility: visible;
    }
  }
  @keyframes owlWaveL {
    to {
      transform: rotate(-14deg);
    }
  }
  @keyframes owlWaveR {
    to {
      transform: rotate(14deg);
    }
  }

  /* The menu owl: a small one above the cards on phones, beside them on wide screens. */
  /* 120px on phones: the bubble's words stay 12px or larger. */
  .menu {
    margin: -6px auto 2px;
    width: 120px;
  }
  @media (min-width: 1100px) {
    .menu {
      position: relative;
      height: 0;
      margin: 0;
      width: 100%;
    }
    .menu .owl {
      position: absolute;
      top: 0;
      right: calc(100% + 16px);
      width: 170px;
    }
  }
</style>
