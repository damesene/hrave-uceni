<script lang="ts">
  import type { ResolvedPathname } from '$app/types';

  interface Props {
    icon: string;
    name: string;
    description: string;
    testid: string;
    /** A link; without it the card is a button calling `onclick`. */
    href?: ResolvedPathname;
    onclick?: () => void;
    /** The current choice (the stored grade in the picker). */
    active?: boolean;
  }

  let { icon, name, description, testid, href, onclick, active = false }: Props = $props();
</script>

{#snippet body()}
  <div class="app-card-icon">{icon}</div>
  <div class="app-card-name">{name}</div>
  <div class="app-card-desc">{description}</div>
{/snippet}

{#if href}
  <a
    class="app-card"
    class:active
    {href}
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
    outline: 3px solid var(--blue);
    outline-offset: 3px;
  }

  .app-card.active {
    border-color: var(--primary);
  }

  .app-card {
    background: var(--card);
    border: 3px solid var(--border);
    border-radius: 20px;
    padding: 32px 20px;
    text-align: center;
    cursor: pointer;
    transition: all 0.2s;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.05);
    text-decoration: none;
    color: inherit;
    font: inherit;
    width: 100%;
  }

  .app-card:hover {
    transform: translateY(-4px);
    box-shadow: 0 10px 28px rgba(0, 0, 0, 0.12);
    border-color: var(--blue);
  }

  .app-card:active {
    transform: scale(0.96);
  }
  .app-card-icon {
    font-size: 3.5rem;
    margin-bottom: 10px;
  }
  .app-card-name {
    overflow-wrap: anywhere;
    font-family: 'Baloo 2', sans-serif;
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
      grid-row: 1 / span 2;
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
  }
</style>
