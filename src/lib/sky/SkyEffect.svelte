<svelte:options namespace="svg" />

<script lang="ts">
  import type { SkyEffectId } from './behaviours.js';
  import { layoutEffect, type Box, type SkyBox } from './layout.js';
  import { PIECES } from './pieces.js';

  /**
   * One sky effect (a spell or a sky item, `SKY_BEHAVIOURS`) drawn into a
   * box: its pieces where the seeded layout puts them, each moving on its
   * own (`.move` only, transforms and opacity; the keyframes leave the piece
   * where it stands, whole, so reduced motion and `still` show the same
   * picture still). `clear`: boxes no scattered piece reaches.
   */
  interface Props {
    effect: SkyEffectId;
    box: SkyBox;
    clear?: readonly Box[];
    still?: boolean;
  }
  let { effect, box, clear = [], still = false }: Props = $props();

  const layers = $derived(layoutEffect(effect, box, clear));
</script>

<g data-effect={effect}>
  {#each layers as layer, l (l)}
    {#each layer as p (p.index)}
      {@const Piece = PIECES[p.piece]}
      <g transform="translate({p.x} {p.y})" data-sky-piece={p.piece}>
        <g
          class="motion m-{p.motion}"
          class:move={!still && p.motion !== 'none'}
          style="--dur: {p.duration}s; --delay: {p.delay}s; --amp: {p.amplitude}; --dir: {p.dir}"
        >
          {#if p.width}
            <Piece {...p} />
          {:else}
            <g transform="rotate({p.rotate}) scale({p.scale})"><Piece {...p} /></g>
          {/if}
        </g>
      </g>
    {/each}
  {/each}
</g>

<style>
  .motion {
    transform-box: fill-box;
    transform-origin: center;
  }
  .m-twinkle.move {
    animation: twinkle var(--dur) ease-in-out var(--delay) infinite;
  }
  .m-shimmer.move {
    animation: twinkle var(--dur) ease-in-out var(--delay) infinite;
  }
  @keyframes twinkle {
    0%,
    100% {
      opacity: 1;
    }
    50% {
      opacity: calc(1 - var(--amp));
    }
  }
  .m-fall.move {
    animation: fall var(--dur) linear var(--delay) infinite;
  }
  @keyframes fall {
    0% {
      transform: translate(0, 0);
      opacity: 0;
    }
    15%,
    80% {
      opacity: 1;
    }
    50% {
      transform: translate(calc(var(--dir) * var(--amp) * 0.3px), calc(var(--amp) * 0.5px));
    }
    100% {
      transform: translate(0, calc(var(--amp) * 1px));
      opacity: 0;
    }
  }
  .m-float.move {
    animation: float var(--dur) ease-in-out var(--delay) infinite;
  }
  @keyframes float {
    0% {
      transform: translate(0, 0) rotate(0);
      opacity: 0;
    }
    15%,
    80% {
      opacity: 1;
    }
    50% {
      transform: translate(calc(var(--dir) * var(--amp) * 0.4px), calc(var(--amp) * 0.5px))
        rotate(calc(var(--dir) * 120deg));
    }
    100% {
      transform: translate(0, calc(var(--amp) * 1px)) rotate(calc(var(--dir) * 240deg));
      opacity: 0;
    }
  }
  .m-drift.move {
    animation: drift var(--dur) ease-in-out var(--delay) infinite;
  }
  @keyframes drift {
    0%,
    100% {
      transform: translate(0, 0);
      opacity: 1;
    }
    33% {
      transform: translate(calc(var(--dir) * var(--amp) * 1px), calc(var(--amp) * -0.6px));
      opacity: 0.4;
    }
    66% {
      transform: translate(calc(var(--dir) * var(--amp) * -0.7px), calc(var(--amp) * -1px));
      opacity: 0.9;
    }
  }
  .m-rise.move {
    animation: rise var(--dur) ease-in-out var(--delay) infinite;
  }
  @keyframes rise {
    0% {
      transform: translate(0, 0);
      opacity: 0;
    }
    15%,
    80% {
      opacity: 1;
    }
    100% {
      transform: translate(calc(var(--dir) * var(--amp) * 0.25px), calc(var(--amp) * -1px));
      opacity: 0;
    }
  }
  .m-bob.move {
    animation: bob var(--dur) ease-in-out var(--delay) infinite;
  }
  @keyframes bob {
    0%,
    100% {
      transform: translate(0, 0) rotate(0);
    }
    50% {
      transform: translate(calc(var(--dir) * var(--amp) * 0.2px), calc(var(--amp) * -1px))
        rotate(calc(var(--dir) * 4deg));
    }
  }
  .m-burst.move {
    animation: burst var(--dur) ease-out var(--delay) infinite;
  }
  @keyframes burst {
    0% {
      transform: scale(0.2);
      opacity: 0;
    }
    8% {
      opacity: 1;
    }
    30% {
      transform: scale(1);
      opacity: 1;
    }
    50%,
    100% {
      transform: scale(1.1);
      opacity: 0;
    }
  }
  .m-wave.move {
    animation: wave var(--dur) ease-in-out var(--delay) infinite;
  }
  @keyframes wave {
    0%,
    100% {
      transform: translateX(0) skewX(0);
    }
    50% {
      transform: translateX(calc(var(--dir) * var(--amp) * -1px)) skewX(calc(var(--dir) * 5deg));
    }
  }
</style>
