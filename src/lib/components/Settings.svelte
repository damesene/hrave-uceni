<script lang="ts">
  import { theme, type ThemePreference } from '#lib/state/theme.svelte.js';
  import ThemeIcon from './ThemeIcon.svelte';

  let open = $state(false);

  const options: { value: ThemePreference; label: string }[] = [
    { value: 'auto', label: 'Automatické' },
    { value: 'morning', label: 'Ráno' },
    { value: 'afternoon', label: 'Odpoledne' },
    { value: 'evening', label: 'Večer' },
    { value: 'night', label: 'Noc' },
  ];

  function handleBackdrop(e: MouseEvent) {
    if (e.target === e.currentTarget) open = false;
  }

  function handleKeydown(e: KeyboardEvent) {
    if (e.key === 'Escape') open = false;
  }
</script>

<svelte:window onkeydown={handleKeydown} />

<button
  class="theme-btn"
  data-testid="theme-button"
  onclick={() => (open = !open)}
  aria-label="Téma"
>
  <!-- The time of day shown now (also with "Automatické"). -->
  <span class="btn-icon"><ThemeIcon kind={theme.timeOfDay} /></span>
</button>

{#if open}
  <!-- Backdrop closes the menu on click; keyboard users close it with Escape (handled on window). -->
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="backdrop" onclick={handleBackdrop}></div>
  <div class="dropdown" role="menu">
    {#each options as opt (opt.value)}
      <button
        class="option"
        data-testid="theme-option"
        data-value={opt.value}
        class:active={theme.preference === opt.value}
        onclick={() => {
          theme.preference = opt.value;
          open = false;
        }}
        role="menuitem"
      >
        <span class="option-icon"><ThemeIcon kind={opt.value} /></span>
        <span class="option-label">{opt.label}</span>
      </button>
    {/each}
  </div>
{/if}

<style>
  .theme-btn {
    position: fixed;
    top: 6px;
    right: 10px;
    z-index: 200;
    width: 44px;
    height: 44px;
    border: 2px solid var(--border);
    border-radius: 50%;
    background: var(--card);
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 1.1rem;
    transition: all 0.2s;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  }

  .theme-btn:hover {
    transform: scale(1.06);
    border-color: var(--hover-border);
  }

  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 300;
  }

  .dropdown {
    position: fixed;
    top: 56px;
    right: 12px;
    z-index: 301;
    /* Opaque in every theme: nothing behind shows through the options. */
    background: var(--card-solid);
    border: 2px solid var(--border);
    border-radius: var(--radius-md);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.2);
    overflow: hidden;
    min-width: 160px;
  }

  .option {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    min-height: 44px;
    padding: 10px 14px;
    border: none;
    background: none;
    cursor: pointer;
    font-family: var(--font-body);
    font-size: 0.9rem;
    color: var(--text);
    transition: background 0.15s;
    border-top: 1px solid var(--border);
  }

  .option:first-child {
    border-top: none;
  }

  .option:hover {
    background: rgba(128, 128, 128, 0.1);
  }

  .option.active {
    background: var(--accent-tint);
    color: var(--accent-ink);
    font-weight: 700;
  }

  .option-icon {
    width: 32px;
    height: 32px;
    flex-shrink: 0;
  }
  .btn-icon {
    width: 34px;
    height: 34px;
  }
</style>
