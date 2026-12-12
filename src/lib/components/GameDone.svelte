<script lang="ts">
  import { medalReaction, type DoneSummary } from '#lib/data/scoring.js';
  import { playEffect } from '#lib/audio/effects.js';
  import { destroySignal } from '#lib/lifecycle.js';
  import { onMount } from 'svelte';
  import { prefersReducedMotion } from 'svelte/motion';
  import Confetti from './Confetti.svelte';
  import Medal from './Medal.svelte';
  import OwlGuide from './OwlGuide.svelte';

  /**
   * The one end screen of every game (the English results page included): the
   * owl standing on the medal (its face by the medal), title, stars, the score or time and a closing line, then "play
   * again" and "leave". Gold and a solved pyramid get confetti; every end
   * plays the fanfare.
   */
  interface Props {
    /** What to show (`scoreSummary`, `resultSummary` or the game's own). */
    summary: DoneSummary;
    /** The restart button's text. */
    restartLabel?: string;
    /** The leave button names where it goes: the variant choice or the settings. */
    exitLabel: string;
    /** Play the game again; without it only the leave button shows. */
    onrestart?: () => void;
    /** Leave the game (the route page navigates). */
    onexit: () => void;
  }

  let { summary, restartLabel = '🔄 Hrát znovu', exitLabel, onrestart, onexit }: Props = $props();

  const reaction = $derived(medalReaction(summary.medal));
  const confetti = $derived(reaction === 'gold');

  /** The fanfare when the done screen appears; restarting or leaving stops it. */
  const destroyed = destroySignal();
  let doneEl: HTMLElement;
  onMount(() => {
    void playEffect('finish', destroyed);
    // Under a game that stays (a solved pyramid), the done screen may start below
    // the fold: bring it into view, at once with reduced motion.
    doneEl.scrollIntoView?.({
      block: 'nearest',
      behavior: prefersReducedMotion.current ? 'instant' : 'smooth',
    });
  });
</script>

{#if confetti}
  <Confetti />
{/if}

<section class="done" data-testid="done-screen" aria-live="polite" bind:this={doneEl}>
  <div class="medal" data-testid="done-medal" data-reaction={reaction}>
    <div class="owl"><OwlGuide {reaction} /></div>
    <Medal kind={reaction} />
    <span class="sr-only">{summary.medal}</span>
  </div>
  <h2 class="title" data-testid="done-title">{summary.title}</h2>
  {#if summary.stars !== undefined}
    <!-- Always three: the ones not earned drawn empty, so the child sees what is left. -->
    <div
      class="stars"
      role="img"
      aria-label="{summary.stars} z 3 hvězd"
      data-testid="done-stars"
      data-stars={summary.stars}
    >
      {#each [0, 1, 2] as i (i)}
        <svg class="star" class:earned={i < summary.stars} viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 2.6l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z" />
        </svg>
      {/each}
    </div>
  {/if}
  {#if summary.score}
    <div class="score-chip">
      <div class="score" data-testid="done-score">{summary.score}</div>
      {#if summary.label}
        <div class="label" data-testid="done-label">{summary.label}</div>
      {/if}
    </div>
  {/if}
  <p class="text" data-testid="done-text">{summary.text}</p>
  <div class="actions">
    {#if onrestart}
      <button class="btn btn-primary btn-lg" data-testid="done-restart" onclick={onrestart}>
        {restartLabel}
      </button>
    {/if}
    <button
      class="btn btn-lg {onrestart ? 'btn-secondary' : 'btn-primary'}"
      data-testid="done-home"
      onclick={onexit}
    >
      {exitLabel}
    </button>
  </div>
</section>

<style>
  .done {
    width: 100%;
    max-width: 560px;
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    padding: 28px 20px 24px;
    text-align: center;
    background: var(--glass-fill);
    backdrop-filter: var(--glass-blur);
    border: 1px solid var(--glass-border);
    border-radius: var(--radius-lg);
    box-shadow: var(--glass-shadow);
  }

  /* The owl stands on the medal's ribbon. */
  .medal {
    display: flex;
    flex-direction: column;
    align-items: center;
  }
  .owl {
    position: relative;
    z-index: 1;
    width: 168px;
    margin-bottom: -26px;
  }

  .title {
    font-family: var(--font-display);
    font-size: var(--fs-2xl);
    line-height: 1.15;
    color: var(--text);
  }

  .stars {
    display: flex;
    gap: 6px;
  }
  .star {
    width: 36px;
    height: 36px;
    fill: var(--disabled-bg);
    stroke: var(--border-strong);
    stroke-width: 1.5;
    stroke-linejoin: round;
  }
  .star.earned {
    fill: var(--star);
    stroke: var(--star-edge);
  }

  .score-chip {
    display: flex;
    flex-direction: column;
    align-items: center;
    margin-top: 4px;
    padding: 8px 24px;
    border-radius: var(--radius-md);
    background: var(--subject-tint);
  }

  .score {
    font-family: var(--font-display);
    font-size: var(--fs-3xl);
    font-weight: 800;
    line-height: 1.1;
    color: var(--subject-ink);
    font-variant-numeric: tabular-nums;
  }

  .label {
    font-size: var(--fs-sm);
    font-weight: 700;
    /* On the tint: body text (muted text is for glass). */
    color: var(--text);
  }

  .text {
    font-size: var(--fs-lg);
    font-weight: 700;
    color: var(--text);
  }

  .actions {
    display: flex;
    gap: 12px;
    margin-top: 12px;
    flex-wrap: wrap;
    justify-content: center;
  }

  @media (max-width: 400px) {
    .owl {
      width: 136px;
      margin-bottom: -21px;
    }
    .actions {
      flex-direction: column;
      align-self: stretch;
    }
  }
</style>
