<script lang="ts">
  import type { Hand } from '#lib/games/world/dial-drag.js';

  /** The − and + buttons of one hand of the dial to set, in the hand's colour. */
  interface Props {
    hand: Hand;
    /** Moves the hand one step back (−1) or on (+1): an hour, or 5 minutes. */
    onstep: (hand: Hand, delta: number) => void;
    /** Marked after a wrong answer: this hand is wrong (no right value shown). */
    wrong?: boolean;
  }

  let { hand, onstep, wrong = false }: Props = $props();

  const LOOK = {
    // The hands' colours (ClockDial), lighter in the dark themes (global.css).
    hour: { name: 'Hodinová', label: 'hodiny', color: 'var(--hand-hour)' },
    minute: { name: 'Minutová', label: 'minuty', color: 'var(--hand-minute)' },
  } as const;
  const look = $derived(LOOK[hand]);
</script>

<div class="hand-control" class:wrong style:--hand={look.color} data-testid="clock-{hand}-control">
  <div class="steps">
    <button
      class="step"
      data-testid="clock-{hand}-dec"
      aria-label="{look.name} ručička zpět"
      onclick={() => onstep(hand, -1)}
    >
      −
    </button>
    <button
      class="step"
      data-testid="clock-{hand}-inc"
      aria-label="{look.name} ručička vpřed"
      onclick={() => onstep(hand, 1)}
    >
      +
    </button>
  </div>
  <span class="hand-label">
    {#if wrong}<span class="mark" aria-hidden="true">✗</span><span class="sr-only">
        špatně
      </span>{:else}<span class="swatch"></span>{/if}
    {look.label}
  </span>
</div>

<style>
  /* Read by screen readers, not shown. */
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: -1px;
    padding: 0;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
    border: 0;
  }

  .hand-control {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
  }

  .steps {
    display: flex;
    gap: 6px;
  }

  .step {
    width: 48px;
    height: 48px;
    border: 3px solid var(--hand);
    border-radius: var(--radius-md);
    background: var(--card-solid);
    color: var(--hand);
    font-family: var(--font-display);
    font-size: 1.6rem;
    font-weight: 800;
    line-height: 1;
    cursor: pointer;
  }

  /* − then + everywhere, beside the clock too: one order to learn. */

  .step:active {
    transform: scale(0.93);
  }

  .hand-label {
    display: flex;
    align-items: center;
    gap: 5px;
    padding: 0 8px;
    border-radius: var(--radius-sm);
    font-family: var(--font-display);
    font-size: 1rem;
    font-weight: 700;
    color: var(--text);
  }

  .swatch {
    width: 14px;
    height: 14px;
    border-radius: 50%;
    background: var(--hand);
  }

  /* A wrong hand: its label turns into a red ✗ tag. */
  .wrong .hand-label {
    background: var(--danger-frame);
    color: var(--card-solid);
  }

  .mark {
    font-weight: 800;
  }
</style>
