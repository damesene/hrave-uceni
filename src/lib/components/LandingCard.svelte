<script lang="ts">
  import type { ResolvedPathname } from '$app/types';
  import type { SubjectId } from '#lib/curriculum/types.js';
  import type { IconId } from '#lib/icons/icons.js';
  import Icon from './Icon.svelte';

  interface Props {
    /** The subject's icon (the grade hub). */
    icon?: IconId;
    /** A number in a disc of the icon set's shape instead (the grade picker: the grade). */
    number?: string;
    name: string;
    description: string;
    testid: string;
    /** A link; without it the card is a button calling `onclick`. */
    href?: ResolvedPathname;
    onclick?: () => void;
    /** The current choice (the stored grade in the picker). */
    active?: boolean;
    /** A subject card (the grade hub): its accent colours. */
    subject?: SubjectId;
    /** What is inside (the subject's games), shown as a row of icons. */
    games?: readonly { icon: IconId; name: string }[];
  }

  let {
    icon,
    number,
    name,
    description,
    testid,
    href,
    onclick,
    active = false,
    subject,
    games = [],
  }: Props = $props();
</script>

{#snippet body()}
  {#if active}<span class="active-label" data-testid="{testid}-active">✓ Tvoje třída</span>{/if}
  {#if icon}
    <div class="app-card-icon disc"><Icon id={icon} size={88} /></div>
  {:else}
    <div class="app-card-icon disc" aria-hidden="true">
      <span class="number" data-testid="{testid}-number">{number}</span>
    </div>
  {/if}
  <div class="app-card-name">{name}</div>
  <div class="app-card-desc">{description}</div>
  {#if games.length > 0}
    <!-- Rows of equal length: up to 4 in one row, more split in two. -->
    <ul
      class="games"
      data-testid="{testid}-games"
      aria-label="Hry"
      style:--cols={games.length <= 4 ? games.length : Math.ceil(games.length / 2)}
    >
      {#each games as game (game.name)}
        <li title={game.name}>
          <Icon id={game.icon} size={34} /><span class="sr-only">{game.name}</span>
        </li>
      {/each}
    </ul>
  {/if}
{/snippet}

{#if href}
  <a
    class="app-card"
    class:active
    {href}
    data-subject={subject}
    data-testid={testid}
    aria-current={active ? 'true' : undefined}
  >
    {@render body()}
  </a>
{:else}
  <button
    type="button"
    class="app-card"
    class:active
    data-testid={testid}
    aria-pressed={active}
    {onclick}
  >
    {@render body()}
  </button>
{/if}

<style>
  .app-card:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: 3px;
  }

  .app-card.active {
    position: relative;
    border-color: var(--accent-ink);
  }
  .active-label {
    position: absolute;
    top: -14px;
    left: 50%;
    transform: translateX(-50%);
    padding: 2px 12px;
    border-radius: var(--radius-pill);
    background: var(--accent-ink);
    color: var(--card-solid);
    font-family: var(--font-display);
    font-size: var(--fs-sm);
    font-weight: 700;
    white-space: nowrap;
  }

  .app-card {
    background: var(--glass-fill);
    backdrop-filter: var(--glass-blur);
    border: 1px solid var(--glass-border);
    border-radius: var(--radius-lg);
    padding: 32px 20px;
    text-align: center;
    cursor: pointer;
    transition: all 0.2s;
    box-shadow: var(--glass-shadow);
    text-decoration: none;
    color: inherit;
    font: inherit;
    width: 100%;
  }

  @media (hover: hover) {
    .app-card:hover {
      transform: translateY(-4px);
      box-shadow: 0 10px 28px rgba(0, 0, 0, 0.12);
      border-color: var(--hover-border);
    }
    .app-card[data-subject]:hover {
      border-color: var(--subject-accent);
    }
  }

  .app-card:active {
    transform: scale(0.96);
  }
  .app-card-icon {
    font-size: 3.5rem;
    margin-bottom: 10px;
  }
  /* A subject's own icon: the disc is its tile. */
  .app-card-icon.disc {
    display: flex;
    justify-content: center;
    margin: 0 auto 12px;
  }
  /* The grade's number in a disc as large as a subject icon, in the violet accent. */
  .number {
    display: flex;
    align-items: center;
    justify-content: center;
    width: var(--icon-size, 88px);
    height: var(--icon-size, 88px);
    border-radius: 50%;
    background: var(--accent-tint);
    box-shadow: inset 0 0 0 2px var(--icon-rim);
    color: var(--accent-ink);
    font-family: var(--font-display);
    font-size: calc(var(--icon-size, 88px) * 0.6);
    font-weight: 800;
    line-height: 1;
  }
  /* What is inside: decorative icons, not buttons. */
  .games {
    display: grid;
    grid-template-columns: repeat(var(--cols), 34px);
    justify-content: center;
    gap: 4px;
    margin-top: 12px;
    padding: 0;
    list-style: none;
  }
  .games li {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 34px;
    height: 34px;
  }
  .app-card[data-subject] .app-card-desc {
    color: var(--subject-ink);
    font-weight: 700;
  }
  .app-card-name {
    overflow-wrap: anywhere;
    font-family: var(--font-display);
    font-size: 1.4rem;
    font-weight: 700;
    color: var(--text);
  }
  .app-card-desc {
    overflow-wrap: anywhere;
    font-size: 0.9rem;
    color: var(--text-light);
    margin-top: 4px;
  }

  /* Phones: one big card per row (LandingScene), the icon beside the text. */
  @media (max-width: 640px) {
    .app-card {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      column-gap: 18px;
      align-items: center;
      padding: 18px 22px;
      text-align: left;
    }
    .app-card-icon {
      grid-row: 1 / span 3;
      font-size: 3rem;
      line-height: 1;
      margin: 0;
    }
    .app-card-name {
      align-self: end;
      font-size: 1.6rem;
      line-height: 1.2;
    }
    .app-card-desc {
      align-self: start;
      font-size: 1rem;
      margin-top: 0;
    }
    .app-card-icon.disc {
      --icon-size: 72px;
      margin: 0;
    }
    .games {
      justify-content: start;
      margin-top: 6px;
    }
  }
</style>
