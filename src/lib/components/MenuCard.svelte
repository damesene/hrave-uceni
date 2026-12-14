<script lang="ts">
  import type { ResolvedPathname } from '$app/types';
  import type { IconId } from '#lib/icons/icons.js';
  import Icon from './Icon.svelte';
  import Stars from './Stars.svelte';

  /**
   * A menu card: a calm card with the game's own icon (or a word set's emoji on
   * a soft tile), the name and one line under it, and a short line in the
   * subject's accent at the bottom. Every menu uses it (word sets, games,
   * sections, variants), in a `.menu-grid`.
   */
  interface Props {
    href: ResolvedPathname;
    name: string;
    /** The icon from the icon set (games, sections, variants). */
    icon?: IconId;
    /** An emoji on a soft tile instead (word sets, which have no drawn icon). */
    emoji?: string;
    description: string;
    testid: string;
    /** A small line above the name ("Unit 1"). */
    eyebrow?: string;
    /** Spans the whole menu row. */
    wide?: boolean;
    /** Larger, the icon beside the text (the English Learn card). */
    large?: boolean;
    /** Why the card cannot be opened (shown on it); the card is a link otherwise. */
    disabledReason?: string;
    /** `data-category` for the word-set cards. */
    category?: string;
    /**
     * Logged in (accounts plan, A11): the stars of the game's best result, 0
     * to 3. Left out, none show (logged out, a game without stars).
     */
    stars?: number;
    /** Logged in: a unit's words known, shown as "umím 6 z 10" with a bar once one is known. */
    known?: { known: number; total: number };
  }

  let {
    href,
    name,
    icon,
    emoji = '',
    description,
    testid,
    eyebrow,
    wide,
    large,
    disabledReason,
    category,
    stars,
    known,
  }: Props = $props();

  /** Two emoji ("1️⃣1️⃣") share the tile at a smaller size. */
  const double = $derived([...new Intl.Segmenter().segment(emoji)].length > 1);
</script>

{#snippet body()}
  {#if icon}
    <span class="disc"><Icon id={icon} /></span>
  {:else}
    <span class="tile" class:double aria-hidden="true">{emoji}</span>
  {/if}
  <span class="text">
    {#if eyebrow}<span class="eyebrow">{eyebrow}</span>{/if}
    <span class="name">{name}</span>
    <small class:reason={!!disabledReason}>{disabledReason ?? description}</small>
    {#if stars !== undefined}
      <span class="best">
        <Stars
          {stars}
          small
          label="Nejlepší výsledek: {stars} ze 3 hvězd"
          testid="{testid}-stars"
        />
      </span>
    {/if}
    {#if known && known.known > 0}
      <span class="known" data-testid="{testid}-known" data-known={known.known}>
        <span class="known-text">umím {known.known} z {known.total}</span>
        <span class="known-bar" aria-hidden="true">
          <span style:width="{(100 * known.known) / known.total}%"></span>
        </span>
      </span>
    {/if}
  </span>
{/snippet}

{#if disabledReason}
  <!-- A link without href, announced as a dimmed link; out of the tab order. -->
  <a
    class="card glass disabled"
    class:wide
    class:large
    data-testid={testid}
    data-category={category}
    role="link"
    aria-disabled="true"
  >
    {@render body()}
  </a>
{:else}
  <a class="card glass" class:wide class:large {href} data-testid={testid} data-category={category}>
    {@render body()}
  </a>
{/if}

<style>
  .card {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
    border-radius: var(--radius-lg);
    padding: 18px 12px 16px;
    text-align: center;
    cursor: pointer;
    transition:
      transform 0.15s,
      box-shadow 0.15s,
      border-color 0.15s;
    color: var(--text);
    text-decoration: none;
  }

  /* The subject's colour, only as a short line at the bottom edge. */
  .card::after {
    content: '';
    position: absolute;
    bottom: -2px;
    left: 50%;
    width: 28px;
    height: 3px;
    margin-left: -14px;
    border-radius: 3px;
    background: var(--subject-accent);
    opacity: 0.55;
  }
  :global(body:is(.evening, .night)) .card::after {
    background: var(--subject-ink);
    opacity: 0.5;
  }

  @media (hover: hover) {
    a.card:not(.disabled):hover {
      transform: translateY(-3px);
      box-shadow: var(--shadow-lg);
      border-color: var(--subject-accent);
    }
  }
  a.card:not(.disabled):active {
    transform: scale(0.97);
  }
  .card.disabled {
    cursor: not-allowed;
    opacity: 0.6;
    filter: grayscale(0.7);
    box-shadow: none;
  }

  /* The icon is its own round tile. */
  .disc {
    --icon-size: 64px;
    flex-shrink: 0;
  }

  /* A word set's emoji in the same round disc as a drawn icon (Icon.svelte): one family. */
  .tile {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 64px;
    height: 64px;
    flex-shrink: 0;
    border-radius: 50%;
    /* The subject disc, as the games' icons: a unit picks an emoji that shows on it. */
    background: var(--subject-icon-bg);
    box-shadow: inset 0 0 0 2px var(--icon-rim);
    font-size: 2rem;
    line-height: 1;
  }

  .tile.double {
    font-size: 1.3rem;
    letter-spacing: -2px;
  }

  .text {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    min-width: 0;
  }

  .eyebrow {
    font-family: var(--font-display);
    font-size: var(--fs-xs);
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--subject-ink);
  }

  .name {
    font-family: var(--font-display);
    font-size: var(--fs-lg);
    font-weight: 700;
    line-height: 1.2;
    overflow-wrap: anywhere;
  }

  small {
    display: block;
    font-size: var(--fs-sm);
    line-height: 1.3;
    color: var(--text-light);
  }
  small.reason {
    font-weight: 700;
    color: var(--text);
  }

  /* Logged in only (A11): the best result's stars, a unit's words known. */
  /* At the foot of the card, so the stars of a row of cards line up. */
  .best,
  .known {
    margin-top: auto;
    padding-top: 6px;
  }
  .known {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 3px;
    width: 100px;
  }
  .known-text {
    font-size: var(--fs-xs);
    font-weight: 700;
    color: var(--subject-ink);
  }
  .known-bar {
    display: block;
    width: 100%;
    height: 6px;
    border-radius: var(--radius-pill);
    background: var(--progress-future);
    overflow: hidden;
  }
  .known-bar > span {
    display: block;
    height: 100%;
    border-radius: inherit;
    background: var(--subject-accent);
  }

  /* The large card: icon beside the text. */
  .large {
    flex-direction: row;
    justify-content: center;
    gap: 18px;
    padding: 20px 24px;
    text-align: left;
  }
  .large .text {
    align-items: flex-start;
  }
  .large .tile {
    width: 76px;
    height: 76px;
    font-size: 2.7rem;
  }
  .large .disc {
    --icon-size: 76px;
  }
  .large .name {
    font-size: var(--fs-xl);
  }

  @media (max-width: 500px) {
    .card {
      padding: 14px 8px 12px;
      gap: 8px;
    }
    .tile {
      width: 56px;
      height: 56px;
      font-size: 1.9rem;
    }
    .disc {
      --icon-size: 56px;
    }
    .large {
      padding: 16px;
      gap: 14px;
    }
    .large .tile {
      width: 64px;
      height: 64px;
      font-size: 2.3rem;
    }
    .large .disc {
      --icon-size: 64px;
    }
    .name {
      font-size: 1.1rem;
    }
    small {
      font-size: var(--fs-xs);
    }
  }
</style>
