<script lang="ts">
  import { medalReaction, type DoneSummary } from '#lib/data/scoring.js';
  import { playEffect } from '#lib/audio/effects.js';
  import { destroySignal } from '#lib/lifecycle.js';
  import { onMount, type Snippet } from 'svelte';
  import { prefersReducedMotion } from 'svelte/motion';
  import Acorn from './Acorn.svelte';
  import AcornAmount from './AcornAmount.svelte';
  import Confetti from './Confetti.svelte';
  import Medal from './Medal.svelte';
  import Stars from './Stars.svelte';
  import OwlGuide from './OwlGuide.svelte';
  import { account } from '#lib/state/account.svelte.js';
  import { dressedOwl } from '#lib/state/owl-outfit.js';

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
    /** More under the closing line (a practice round: what got better). */
    children?: Snippet;
  }

  let {
    summary,
    restartLabel = '🔄 Hrát znovu',
    exitLabel,
    onrestart,
    onexit,
    children,
  }: Props = $props();

  const reaction = $derived(medalReaction(summary.medal));

  /**
   * The acorns this game brought (F6), a logged-in child only: noted when the
   * game finished (`gameRecorder`), just before this screen or while it shows
   * (the English results come a page later).
   */
  const shownFrom = Date.now() - 15_000;
  const award = $derived.by(() => {
    const last = account.lastAward;
    return last && last.at >= shownFrom ? last : null;
  });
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

<section class="done glass" data-testid="done-screen" aria-live="polite" bind:this={doneEl}>
  <div class="medal" data-testid="done-medal" data-reaction={reaction}>
    <div class="owl"><OwlGuide {reaction} worn={dressedOwl({ bubble: false })} /></div>
    <Medal kind={reaction} />
    <span class="sr-only">{summary.medal}</span>
  </div>
  <h2 class="title" data-testid="done-title">{summary.title}</h2>
  {#if summary.stars !== undefined}
    <!-- Always three: the ones not earned drawn empty, so the child sees what is left. -->
    <Stars stars={summary.stars} label="{summary.stars} z 3 hvězd" testid="done-stars" />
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
  {#if award && (award.n > 0 || award.capped)}
    <p class="acorns" data-testid="done-acorns" data-acorns={award.n} data-capped={award.capped}>
      {#if award.n > 0}<span class="acorns-got"><AcornAmount n={award.n} sign="+" /></span>{/if}
      {#if award.capped}
        <span class="acorns-cap">Dnes už máš všechny žaludy<Acorn />, zítra další</span>
      {/if}
    </p>
  {/if}
  {@render children?.()}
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
    border-radius: var(--radius-lg);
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

  .acorns {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
  }
  .acorns-got {
    padding: 2px 14px;
    border-radius: var(--radius-pill);
    background: var(--card-solid);
    border: 2px solid var(--border-strong);
    font-family: var(--font-display);
    font-size: var(--fs-lg);
    font-weight: 700;
    color: var(--text);
  }
  /* Calm, never a warning: the game still counts. */
  .acorns-cap {
    font-size: var(--fs-sm);
    font-weight: 700;
    color: var(--text-light);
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
