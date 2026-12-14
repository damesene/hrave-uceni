<script lang="ts">
  import { tick } from 'svelte';
  import type { ResolvedPathname } from '$app/types';
  import type { Profile } from '#lib/state/account.svelte.js';
  import { theme, type ThemePreference } from '#lib/state/theme.svelte.js';
  import ThemeIcon from './ThemeIcon.svelte';

  /**
   * The menu in the top right corner of every page (the theme button's place):
   * a person button (logged in: the child's avatar or initial) opening a small menu. Logged out: "Přihlásit" and "Téma";
   * logged in: the child's avatar and name, "Můj pokrok", "Téma", "Odhlásit".
   * Opening it makes no request (A2). "Téma" is a second step in the same menu.
   */
  interface Props {
    profile: Profile | null;
    loginHref: ResolvedPathname;
    /** "Můj pokrok" of the current grade; null when no grade is known (left out). */
    meHref: ResolvedPathname | null;
    onlogout: () => void;
  }

  let { profile, loginHref, meHref, onlogout }: Props = $props();

  const THEMES: { value: ThemePreference; label: string }[] = [
    { value: 'auto', label: 'Automatické' },
    { value: 'morning', label: 'Ráno' },
    { value: 'afternoon', label: 'Odpoledne' },
    { value: 'evening', label: 'Večer' },
    { value: 'night', label: 'Noc' },
  ];

  const uid = $props.id();
  const menuId = `app-menu-${uid}`;

  let open = $state(false);
  let view = $state<'main' | 'theme'>('main');
  let button = $state<HTMLButtonElement>();
  let menu = $state<HTMLDivElement>();

  const initial = $derived(profile ? profile.avatar || profile.name.charAt(0).toUpperCase() : '');
  const themeLabel = $derived(THEMES.find((t) => t.value === theme.preference)?.label ?? '');

  function items(): HTMLElement[] {
    return menu ? [...menu.querySelectorAll<HTMLElement>('[role^="menuitem"]')] : [];
  }

  /** Focus the item at `index` of the shown step (negative counts from the end). */
  async function focusItem(index: number) {
    await tick();
    const all = items();
    all.at(index)?.focus();
  }

  async function show(step: 'main' | 'theme', focus = 0) {
    view = step;
    open = true;
    await focusItem(focus);
  }

  function close(refocus = true) {
    if (!open) return;
    open = false;
    view = 'main';
    if (refocus) button?.focus();
  }

  function toggle() {
    if (open) close();
    else void show('main');
  }

  function onButtonKey(e: KeyboardEvent) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      void show('main', e.key === 'ArrowDown' ? 0 : -1);
    }
  }

  function onMenuKey(e: KeyboardEvent) {
    const all = items();
    const at = all.indexOf(document.activeElement as HTMLElement);
    const move = (to: number) => {
      e.preventDefault();
      all[(to + all.length) % all.length]?.focus();
    };
    if (e.key === 'ArrowDown') move(at + 1);
    else if (e.key === 'ArrowUp') move(at < 0 ? -1 : at - 1);
    else if (e.key === 'Home') move(0);
    else if (e.key === 'End') move(all.length - 1);
    else if (e.key === 'ArrowLeft' && view === 'theme') {
      e.preventDefault();
      void show('main', themeIndex());
    } else if (e.key === 'Tab') close(false);
  }

  /** The "Téma" item's place in the main step, to land on it when coming back. */
  function themeIndex() {
    return profile && !meHref ? 0 : 1;
  }

  function onWindowKey(e: KeyboardEvent) {
    if (open && e.key === 'Escape') {
      e.preventDefault();
      close();
    }
  }

  function pick(value: ThemePreference) {
    theme.preference = value;
    close();
  }

  function logout() {
    close();
    onlogout();
  }
</script>

<svelte:window onkeydown={onWindowKey} />

<button
  bind:this={button}
  class="menu-btn"
  data-testid="menu-button"
  aria-label={profile ? `Nabídka: ${profile.name}` : 'Nabídka'}
  aria-haspopup="menu"
  aria-expanded={open}
  aria-controls={menuId}
  onclick={toggle}
  onkeydown={onButtonKey}
>
  {#if profile}
    <!-- Logged in: the child's avatar, else the name's first letter (the menu's own disc). -->
    <span class="avatar" aria-hidden="true" data-testid="menu-avatar">{initial}</span>
  {:else}
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle cx="12" cy="8.5" r="4" />
      <path d="M4.5 20.5c.8-4 3.9-6.5 7.5-6.5s6.7 2.5 7.5 6.5" />
    </svg>
  {/if}
</button>

{#if open}
  <!-- An outside tap closes the menu; keyboard users close it with Escape (on window). -->
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="backdrop" data-testid="menu-backdrop" onclick={() => close()}></div>
  <div
    bind:this={menu}
    id={menuId}
    class="menu"
    role="menu"
    tabindex="-1"
    aria-label={view === 'theme' ? 'Téma' : 'Nabídka'}
    data-testid="app-menu"
    onkeydown={onMenuKey}
  >
    {#if view === 'main'}
      {#if profile}
        <div class="who" data-testid="menu-profile">
          <span class="avatar" aria-hidden="true">{initial}</span>
          <span class="name">{profile.name}</span>
        </div>
        {#if meHref}
          <a
            class="item"
            role="menuitem"
            href={meHref}
            data-testid="menu-me"
            onclick={() => close(false)}
          >
            <span class="item-icon" aria-hidden="true">⭐</span>
            <span class="label">Můj pokrok</span>
          </a>
        {/if}
      {:else}
        <a
          class="item"
          role="menuitem"
          href={loginHref}
          data-testid="menu-login"
          onclick={() => close(false)}
        >
          <span class="item-icon person" aria-hidden="true">
            <svg viewBox="0 0 24 24" focusable="false">
              <circle cx="12" cy="8.5" r="4" />
              <path d="M4.5 20.5c.8-4 3.9-6.5 7.5-6.5s6.7 2.5 7.5 6.5" />
            </svg>
          </span>
          <span class="label">Přihlásit</span>
        </a>
      {/if}
      <button
        class="item"
        role="menuitem"
        aria-haspopup="menu"
        data-testid="menu-theme"
        onclick={() => show('theme', 1)}
      >
        <span class="item-icon"><ThemeIcon kind={theme.preference} /></span>
        <span class="label">Téma</span>
        <span class="value">{themeLabel} ›</span>
      </button>
      {#if profile}
        <button class="item" role="menuitem" data-testid="menu-logout" onclick={logout}>
          <span class="item-icon" aria-hidden="true">👋</span>
          <span class="label">Odhlásit</span>
        </button>
      {/if}
    {:else}
      <button
        class="item back"
        role="menuitem"
        data-testid="menu-theme-back"
        onclick={() => show('main', themeIndex())}
      >
        <span class="item-icon" aria-hidden="true">‹</span>
        <span class="label">Zpět</span>
      </button>
      {#each THEMES as opt (opt.value)}
        <button
          class="item"
          role="menuitemradio"
          aria-checked={theme.preference === opt.value}
          data-testid="theme-option"
          data-value={opt.value}
          class:active={theme.preference === opt.value}
          onclick={() => pick(opt.value)}
        >
          <span class="item-icon"><ThemeIcon kind={opt.value} /></span>
          <span class="label">{opt.label}</span>
        </button>
      {/each}
    {/if}
  </div>
{/if}

<style>
  /* The theme button's place and look: round, opaque, above everything. */
  .menu-btn {
    position: fixed;
    top: 4px;
    right: 8px;
    z-index: 200;
    width: 48px;
    height: 48px;
    border: 2px solid var(--border);
    border-radius: 50%;
    background: var(--card);
    color: var(--text-light);
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: var(--shadow-sm);
    transition:
      transform 0.2s,
      border-color 0.2s;
  }

  @media (hover: hover) and (pointer: fine) {
    .menu-btn:hover {
      transform: scale(1.06);
      border-color: var(--hover-border);
    }
  }

  svg {
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
  }

  .menu-btn svg {
    width: 24px;
    height: 24px;
  }

  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 300;
  }

  /* A small control, so opaque in every theme (no glass). */
  .menu {
    position: fixed;
    top: 58px;
    right: 8px;
    z-index: 301;
    background: var(--card-solid);
    border: 2px solid var(--border);
    border-radius: var(--radius-md);
    box-shadow: var(--shadow-lg);
    overflow: hidden;
    min-width: 220px;
    max-width: calc(100vw - 16px);
    max-height: calc(100dvh - 66px);
    overflow-y: auto;
  }

  .who {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 14px;
    font-family: var(--font-display);
    font-weight: 700;
    font-size: var(--fs-md);
    color: var(--text);
    border-bottom: 1px solid var(--border);
  }

  .avatar {
    flex-shrink: 0;
    width: 40px;
    height: 40px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    background: var(--accent);
    color: var(--on-accent);
    font-size: 1.25rem;
    line-height: 1;
  }

  .name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .item {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    min-height: 48px;
    padding: 8px 14px;
    border: none;
    border-top: 1px solid var(--border);
    background: none;
    cursor: pointer;
    font-family: var(--font-body);
    font-size: var(--fs-md);
    color: var(--text);
    text-decoration: none;
    text-align: left;
    transition: background 0.15s;
  }

  .who + .item,
  .item:first-child {
    border-top: none;
  }

  @media (hover: hover) and (pointer: fine) {
    .item:hover {
      background: var(--sunken);
    }
  }

  .item:focus-visible {
    outline-offset: -3px;
  }

  .item.active {
    background: var(--accent-tint);
    color: var(--accent-ink);
    font-weight: 700;
  }

  .item-icon {
    width: 32px;
    height: 32px;
    flex-shrink: 0;
    display: grid;
    place-items: center;
    font-size: 1.25rem;
    line-height: 1;
  }

  .item-icon.person {
    color: var(--text-light);
  }

  .item-icon.person svg {
    width: 24px;
    height: 24px;
  }

  .label {
    flex: 1;
  }

  .value {
    font-size: var(--fs-sm);
    color: var(--text-light);
    white-space: nowrap;
  }
</style>
