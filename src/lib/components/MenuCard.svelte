<script lang="ts">
  import type { ResolvedPathname } from '$app/types';

  interface Props {
    href: ResolvedPathname;
    name: string;
    icon: string;
    description: string;
    testid: string;
    /** A filled card's background (white text); a plain card when left out. */
    fill?: string;
    iconColor?: string;
    wide?: boolean;
    /** Larger name, icon gap and padding (the English Learn card). */
    large?: boolean;
    /** Why the card cannot be opened (shown on it); the card is a link otherwise. */
    disabledReason?: string;
  }

  let {
    href,
    name,
    icon,
    description,
    testid,
    fill,
    iconColor,
    wide,
    large,
    disabledReason,
  }: Props = $props();
</script>

{#snippet body()}
  <div class="icon" style:color={fill ? undefined : iconColor}>{icon}</div>
  <div class="name">{name}</div>
  <small>{disabledReason ?? description}</small>
{/snippet}

{#if disabledReason}
  <!-- A link without href, announced as a dimmed link; out of the tab order. -->
  <a
    class="card disabled"
    class:filled={!!fill}
    class:wide
    class:large
    style:background={fill}
    data-testid={testid}
    role="link"
    aria-disabled="true"
  >
    {@render body()}
  </a>
{:else}
  <a
    class="card"
    class:filled={!!fill}
    class:wide
    class:large
    style:background={fill}
    {href}
    data-testid={testid}
  >
    {@render body()}
  </a>
{/if}

<style>
  .card {
    display: block;
    background: var(--card);
    border: 3px solid var(--border);
    border-radius: 18px;
    padding: 20px 12px;
    text-align: center;
    cursor: pointer;
    transition: all 0.2s;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.05);
    font-family: inherit;
    color: var(--text);
    text-decoration: none;
  }
  .card.filled {
    border-color: transparent;
    color: white;
  }
  .card.wide {
    grid-column: 1 / -1;
  }

  a.card:not(.disabled):hover {
    transform: translateY(-3px);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
  }
  a.card:not(.filled):not(.disabled):hover {
    border-color: var(--blue);
  }
  a.card:not(.disabled):active {
    transform: scale(0.96);
  }
  .card.disabled {
    cursor: not-allowed;
    opacity: 0.5;
    filter: grayscale(0.6);
  }

  .icon {
    font-size: 2.5rem;
    margin-bottom: 6px;
  }
  .name {
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.1rem;
    font-weight: 600;
  }
  .large {
    padding: 20px 16px;
  }
  .large .icon {
    margin-bottom: 4px;
  }
  .large .name {
    font-size: 1.3rem;
    font-weight: 700;
  }
  small {
    display: block;
    font-family: 'Nunito', sans-serif;
    font-size: 0.85rem;
    margin-top: 4px;
    color: var(--text-light);
  }
  .large small {
    margin-top: 2px;
  }
  .filled small {
    margin-top: 2px;
    font-size: 0.75rem;
    color: inherit;
    opacity: 0.9;
  }

  @media (max-width: 500px) {
    .card {
      padding: 14px 8px;
    }
    .large {
      padding: 16px 12px;
    }
    .icon {
      font-size: 2rem;
    }
  }
</style>
