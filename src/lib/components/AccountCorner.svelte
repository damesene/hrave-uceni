<script lang="ts">
  import type { ResolvedPathname } from '$app/types';
  import type { Profile } from '#lib/state/account.svelte.js';

  /**
   * The account in the grade page's corner (accounts plan, A6): logged out a
   * small round button to log in, logged in the avatar and the name, a link to
   * "Můj pokrok". Small and quiet: the app never asks for a login.
   */
  interface Props {
    profile: Profile | null;
    loginHref: ResolvedPathname;
    meHref: ResolvedPathname;
  }

  let { profile, loginHref, meHref }: Props = $props();

  /** The avatar emoji, or the name's first letter. */
  const initial = $derived(profile ? profile.avatar || profile.name.charAt(0).toUpperCase() : '');
</script>

{#if profile}
  <a class="corner chip" href={meHref} data-testid="account-chip">
    <span class="avatar" aria-hidden="true">{initial}</span>
    <span class="name">{profile.name}</span>
  </a>
{:else}
  <a class="corner round" href={loginHref} aria-label="Přihlásit" data-testid="account-login">
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="8.5" r="4" />
      <path d="M4.5 20.5c.8-4 3.9-6.5 7.5-6.5s6.7 2.5 7.5 6.5" />
    </svg>
  </a>
{/if}

<style>
  /* The theme button's twin in the other corner (Settings.svelte). */
  .corner {
    position: fixed;
    top: 6px;
    left: 10px;
    z-index: 200;
    height: 48px;
    display: flex;
    align-items: center;
    border: 2px solid var(--border);
    background: var(--card);
    color: var(--text);
    box-shadow: var(--shadow-sm);
    text-decoration: none;
    transition:
      transform 0.2s,
      border-color 0.2s;
  }

  @media (hover: hover) and (pointer: fine) {
    .corner:hover {
      transform: scale(1.04);
      border-color: var(--hover-border);
    }
  }

  .round {
    width: 48px;
    justify-content: center;
    border-radius: 50%;
  }

  .round svg {
    width: 24px;
    height: 24px;
    fill: none;
    stroke: var(--text-light);
    stroke-width: 2;
    stroke-linecap: round;
  }

  .chip {
    gap: 8px;
    padding: 0 16px 0 5px;
    border-radius: var(--radius-pill);
    font-family: var(--font-display);
    font-weight: 700;
    font-size: var(--fs-md);
    max-width: min(240px, calc(100vw - 80px));
  }

  .avatar {
    flex-shrink: 0;
    width: 36px;
    height: 36px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    background: var(--accent);
    color: var(--on-accent);
    font-size: 1.15rem;
    line-height: 1;
  }

  .name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* Phones: the avatar alone, so the title stays clear; the name is still its accessible name. */
  @media (max-width: 600px) {
    .chip {
      padding: 0 5px;
    }
    .name {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  }
</style>
