<script lang="ts">
  import ItemPicture from '#lib/nest/art/ItemPicture.svelte';
  import type { Thought } from '#lib/nest/thoughts.js';

  /**
   * The owl's thought bubble: a cloud with little round puffs leading to the
   * owl's head, so it never reads as her speech bubble. One thought
   * (`chooseThought`); tapping it goes where it is about (`href`), the ✕ hides
   * it for the day (`onhide`). Still: no animation of its own.
   *
   * `place`: `side` beside the owl on "Můj pokrok" (the puffs lead left);
   * `scene` over the nest's top left corner (the puffs lead down right).
   */
  interface Props {
    thought: Thought;
    href: string;
    place: 'side' | 'scene';
    onhide: () => void;
  }

  let { thought, href, place, onhide }: Props = $props();

  /** A cloud in 200 × 100, stretched to the box (its outline keeps its width). */
  const CLOUD =
    'M30 80C8 80 2 60 16 49C6 31 26 13 46 21C54 5 84 3 94 17C106 1 138 3 146 19C166 9 192 21 186 42C200 54 194 82 170 80C162 96 132 98 120 86C108 99 76 98 66 86C54 96 32 94 30 80Z';
</script>

<div class="thought {place}" data-testid="owl-thought" data-kind={thought.kind}>
  <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- the page resolves it (routes) -->
  <a class="cloud" {href} data-testid="owl-thought-go">
    <svg class="shape" viewBox="0 0 200 100" preserveAspectRatio="none" aria-hidden="true">
      <path d={CLOUD} />
    </svg>
    {#if thought.item}
      <span class="pic" aria-hidden="true"><ItemPicture id={thought.item} /></span>
    {/if}
    <span class="text" data-testid="owl-thought-text">{thought.text}</span>
  </a>
  <span class="puffs" aria-hidden="true"><i></i><i></i><i></i></span>
  <button
    class="hide"
    type="button"
    aria-label="Schovat sovino přání na dnešek"
    onclick={onhide}
    data-testid="owl-thought-hide"
  >
    ✕
  </button>
</div>

<style>
  .thought {
    position: relative;
    color: var(--text);
  }

  .cloud {
    position: relative;
    display: flex;
    align-items: center;
    gap: 6px;
    min-height: 64px;
    padding: 20px 26px 22px;
    color: inherit;
    text-decoration: none;
    font-weight: 800;
    font-size: var(--fs-sm);
    line-height: 1.25;
    text-wrap: pretty;
    isolation: isolate;
    -webkit-tap-highlight-color: transparent;
  }
  .shape {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    overflow: visible;
    z-index: -1;
  }
  .shape path {
    fill: var(--card-solid);
    stroke: var(--border-strong);
    stroke-width: 2px;
    vector-effect: non-scaling-stroke;
  }
  .text,
  .pic {
    position: relative;
  }
  .text {
    flex: 1 1 auto;
    min-width: 0;
  }
  .pic {
    flex: none;
    width: 36px;
    height: 36px;
    display: grid;
    place-items: center;
  }
  .pic :global(svg) {
    width: 100%;
    height: 100%;
  }
  .pic :global(.emoji) {
    font-size: 24px;
  }
  .cloud:focus-visible {
    border-radius: var(--radius-lg);
  }
  @media (hover: hover) and (pointer: fine) {
    .cloud:hover .shape path {
      stroke: var(--hover-border, var(--border-strong));
    }
  }

  /* The puffs: three circles, smaller towards the owl. */
  .puffs {
    position: absolute;
    pointer-events: none;
  }
  .puffs i {
    position: absolute;
    border-radius: 50%;
    background: var(--card-solid);
    border: 2px solid var(--border-strong);
  }
  .puffs i:nth-child(1) {
    width: 14px;
    height: 14px;
  }
  .puffs i:nth-child(2) {
    width: 10px;
    height: 10px;
  }
  .puffs i:nth-child(3) {
    width: 7px;
    height: 7px;
  }

  /* Beside the owl: the puffs lead left, towards her head. */
  .side .puffs {
    left: -26px;
    top: 34%;
    width: 30px;
    height: 20px;
  }
  .side .puffs i:nth-child(1) {
    left: 18px;
    top: 6px;
  }
  .side .puffs i:nth-child(2) {
    left: 6px;
    top: 0;
  }
  .side .puffs i:nth-child(3) {
    left: -4px;
    top: -6px;
  }

  /* Over the nest: the puffs lead down and right, to her head. */
  .scene .puffs {
    right: 18%;
    bottom: -26px;
    width: 34px;
    height: 30px;
  }
  .scene .puffs i:nth-child(1) {
    left: 0;
    top: 0;
  }
  .scene .puffs i:nth-child(2) {
    left: 14px;
    top: 14px;
  }
  .scene .puffs i:nth-child(3) {
    left: 26px;
    top: 25px;
  }

  /* The ✕: a small disc on the cloud's corner, a 44px target. */
  .hide {
    position: absolute;
    top: -6px;
    right: -6px;
    width: 28px;
    height: 28px;
    display: grid;
    place-items: center;
    padding: 0;
    border-radius: 50%;
    border: 2px solid var(--border-strong);
    background: var(--card-solid);
    color: var(--text-light);
    font-size: 13px;
    font-weight: 800;
    line-height: 1;
    cursor: pointer;
  }
  .hide::after {
    content: '';
    position: absolute;
    inset: -8px;
  }
  /* A phone: the words keep the room, the picture stays out. */
  @media (max-width: 500px) {
    .pic {
      display: none;
    }
  }
</style>
