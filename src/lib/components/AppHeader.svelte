<script lang="ts">
  import type { ResolvedPathname } from '$app/types';
  import type { IconId } from '#lib/icons/icons.js';
  import { formatTimer, timer } from '#lib/state/timer.svelte.js';
  import { ACORN_FORMS } from '#lib/acorns.js';
  import { plural } from '#lib/czech.js';
  import AcornAmount from './AcornAmount.svelte';
  import Icon from './Icon.svelte';

  interface Props {
    /** Subject name, e.g. "Angličtina" ("hravě" is appended), or a page's title ("Můj pokrok"). */
    title: string;
    /** The subject's icon, before the title. */
    icon?: IconId;
    /** A page's emoji before the title, in a disc like an icon's (pages outside subjects). */
    emoji?: string;
    /** "hravě" after the title in the subject accent (subjects); off on other pages. */
    hrave?: boolean;
    /** "1. třída". */
    gradeName: string;
    /** Category or section ("🎒 Unit 1 – Škola", "Pyramidy"); empty on the subject's start page. */
    section: string;
    /** The section's icon before its name (games and sections; word sets carry an emoji in the text). */
    sectionIcon?: IconId;
    /** Where the back button leads (from `load` data); null: no back link (the picker before a grade). */
    back: ResolvedPathname | null;
    /** True on the subject's start page, where back means home. */
    home: boolean;
    /** The account's acorns, as a chip on the right (nest, garden, feeder, watering); null hides it. */
    balance?: number | null;
  }

  let {
    title,
    icon,
    emoji,
    hrave = true,
    gradeName,
    section,
    sectionIcon,
    back,
    home,
    balance = null,
  }: Props = $props();

  /**
   * A section that starts with an emoji ("🎒 Unit 1 – Škola"): the emoji goes in a
   * small disc like a drawn icon's, so the header mixes no bare emoji with icons.
   */
  const emojiLead = $derived(
    sectionIcon ? null : (section?.match(/^(\p{Extended_Pictographic}\uFE0F?)\s(.*)$/su) ?? null),
  );

  const backLabel = $derived(home ? 'Domů' : 'Zpět');
</script>

<header class="sticky-header">
  <!-- Narrow screens show the icon only; the name stays for screen readers. -->
  {#if back}
    <a
      class="btn btn-secondary btn-sm btn-back"
      data-testid="header-back"
      href={back}
      aria-label={backLabel}
    >
      <span aria-hidden="true">{home ? '🏠' : '⬅'}</span>
      <span class="back-text" aria-hidden="true">{backLabel}</span>
    </a>
  {/if}
  <div class="header-center">
    <h1 data-testid="header-title">
      {#if icon}
        <span class="title-icon"><Icon id={icon} size={26} /></span>
      {:else if emoji}
        <span class="title-icon title-emoji" aria-hidden="true">{emoji}</span>
      {/if}
      <span class="line">
        {#if hrave}{title} <span class="hrave">hravě</span>{:else}{title}{/if}
      </span>
    </h1>
    <!-- Phones drop the grade when there is a section, so the line fits without a cut. -->
    <div class="header-sub" data-testid="header-subtitle" class:has-section={!!section}>
      <span class="grade line">{gradeName}</span>{#if section}<span
          class="grade line"
          aria-hidden="true"
        >
          &nbsp;·&nbsp;
        </span><span class="section">
          {#if sectionIcon}<span class="section-icon">
              <Icon id={sectionIcon} size={18} />
            </span><span class="line">{section}</span>{:else if emojiLead}<span
              class="section-emoji"
              aria-hidden="true"
            >
              {emojiLead[1]}
            </span><span class="line">{` ${emojiLead[2]}`}</span>{:else}<span class="line">
              {section}
            </span>{/if}
        </span>{/if}
    </div>
  </div>
  {#if timer.visible || balance !== null}
    <!-- Right of the title, left of the menu button (AppMenu). -->
    <div class="header-end">
      {#if balance !== null}
        <span
          class="chip balance"
          data-testid="header-balance"
          data-balance={balance}
          aria-label="Máš {plural(balance, ACORN_FORMS)}"
        >
          <AcornAmount n={balance} lead />
        </span>
      {/if}
      {#if timer.visible}
        <div class="chip timer" data-testid="header-timer">
          {#if timer.icon}<span class="timer-icon">{timer.icon}</span>{/if}
          <span class="timer-display">
            {#if !timer.icon}<span class="clock-icon" aria-hidden="true">
                ⏱&nbsp;
              </span>{/if}{formatTimer(timer.seconds)}
          </span>
        </div>
      {/if}
    </div>
  {/if}
</header>

<style>
  .sticky-header {
    position: sticky;
    top: 0;
    z-index: 100;
    width: 100%;
    flex-shrink: 0;
    height: 56px;
    background: var(--header-bg, rgba(255, 248, 231, 0.97));
    backdrop-filter: blur(12px);
    border-bottom: 2px solid var(--border);
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .header-center {
    text-align: center;
    min-width: 0;
  }

  .header-center h1 {
    font-family: var(--font-display);
    font-size: 1.3rem;
    color: var(--text);
    line-height: 1.2;
    white-space: nowrap;
  }

  .header-center h1 .hrave {
    color: var(--subject-ink);
  }

  .header-center h1 {
    display: inline-flex;
    align-items: center;
  }
  .title-icon {
    display: inline-flex;
    margin-right: 6px;
  }
  /*
   * Icons and text on one optical centre: each text run is trimmed to its cap
   * height and baseline (Baloo 2's line box has tall ascenders, so its box centre
   * sits above the letters), and the row centres the icon on that.
   */
  .line {
    text-box: trim-both cap alphabetic;
  }
  /*
   * The icon on the first line's centre (half its cap height below the trimmed
   * top), also when the section wraps onto two lines in a phone game.
   */
  .section {
    --cap-mid: 0.5cap;
    display: inline-flex;
    align-items: flex-start;
    gap: 4px;
    min-width: 0;
  }
  .section > .section-icon,
  .section > .section-emoji {
    margin-top: calc(var(--cap-mid) - 9px);
  }
  /*
   * No text-box (Firefox): the untrimmed line box starts higher above the
   * letters, by half the line height less 0.34em (Baloo 2: ascent 1.08em,
   * descent 0.52em, cap height 0.62em), so the icon moves down by as much. The
   * title's icon is centred on the line box, which sits a little low.
   */
  @supports not (text-box: trim-both cap alphabetic) {
    .section {
      --cap-mid: calc(0.5cap + 0.5lh - 0.34em);
    }
    .title-icon {
      position: relative;
      top: -0.08em;
    }
  }
  /* A page's emoji in a disc the size of a title icon (the subject accent's disc, or violet outside subjects). */
  .title-emoji {
    align-items: center;
    justify-content: center;
    width: var(--icon-size, 26px);
    height: var(--icon-size, 26px);
    border-radius: 50%;
    background: var(--subject-icon-bg, var(--accent-tint));
    box-shadow: inset 0 0 0 1px var(--icon-rim);
    font-size: calc(var(--icon-size, 26px) * 0.62);
    line-height: 1;
  }
  .section-icon {
    display: inline-flex;
    flex-shrink: 0;
  }
  .section-emoji {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    background: var(--subject-icon-bg, var(--accent-tint));
    box-shadow: inset 0 0 0 1px var(--icon-rim);
    flex-shrink: 0;
    font-size: 11px;
    line-height: 1;
  }

  .header-sub {
    font-family: var(--font-display);
    font-size: 0.85rem;
    font-weight: 600;
    color: var(--text-light);
    line-height: 1.2;
    white-space: nowrap;
    /* Every item starts with trimmed text: aligned at the top, they share the cap line. */
    display: flex;
    align-items: flex-start;
    justify-content: center;
  }

  .btn-back {
    position: absolute;
    left: 12px;
    gap: 6px;
    white-space: nowrap;
  }

  /* The acorns and the game time (medal and time as one chip), left of the menu button (AppMenu). */
  .header-end {
    position: absolute;
    right: 60px;
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .chip {
    display: flex;
    align-items: center;
    gap: 4px;
    min-height: 32px;
    padding: 2px 10px;
    border-radius: var(--radius-pill);
    background: var(--card-solid);
    border: 2px solid var(--border);
    font-family: var(--font-display);
    font-size: 0.85rem;
    font-weight: 700;
    color: var(--text);
    white-space: nowrap;
  }

  .balance {
    font-variant-numeric: tabular-nums;
  }

  .timer-icon {
    font-size: 1.05rem;
    line-height: 1;
  }
  .timer-display {
    font-variant-numeric: tabular-nums;
  }

  /* Phones: back is an icon button, the second line is the section alone. */
  @media (max-width: 600px) {
    .btn-back {
      left: 8px;
      width: 44px;
      padding: 0;
    }
    .back-text {
      display: none;
    }
    .header-center {
      max-width: calc(100vw - 120px);
    }
    .header-sub.has-section .grade {
      display: none;
    }
    /*
     * In a game the timer chip takes the right: the line under the title is the
     * part that matters (the subject shows in its colours), so it takes the
     * title's place and may wrap onto two lines instead of being cut.
     */
    .sticky-header:has(.timer) .header-center {
      margin-left: 56px;
      margin-right: 148px;
      max-width: none;
      flex: 1;
      text-align: left;
    }
    .sticky-header:has(.timer) h1 {
      display: none;
    }
    .sticky-header:has(.timer) .header-sub {
      justify-content: flex-start;
      white-space: normal;
      font-size: 0.95rem;
      line-height: 1.15;
      color: var(--text);
    }
    /* A game with the acorns as well (the garden's watering): room for both chips. */
    .sticky-header:has(.timer):has(.balance) .header-center {
      margin-right: 210px;
    }
    /*
     * A page with the acorns (nest, garden, feeder): the title starts after the
     * back link, so it never runs under the chip.
     */
    .sticky-header:has(.balance):not(:has(.timer)) .header-center {
      margin-left: 60px;
      margin-right: 140px;
      max-width: none;
      flex: 1;
      text-align: left;
    }
    .sticky-header:has(.balance):not(:has(.timer)) .header-sub {
      justify-content: flex-start;
    }
    .header-end {
      gap: 4px;
    }
    .chip {
      padding: 2px 8px;
      font-size: 0.8rem;
    }
    .clock-icon {
      display: none;
    }
  }

  @media (max-width: 500px) {
    .header-center h1 {
      font-size: 1.1rem;
    }
    .title-icon {
      --icon-size: 22px;
    }
  }

  @media print {
    .sticky-header {
      display: none;
    }
  }
</style>
