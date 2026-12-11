<script lang="ts">
  import { themePreference, timeOfDay, type ThemePreference } from '#lib/stores/timeOfDay.js';

  let open = $state(false);

  const ICONS: Record<string, string> = {
    morning: '🌅',
    afternoon: '☀️',
    evening: '🌄',
    night: '🌙',
  };

  const options: { value: ThemePreference; label: string; icon: string }[] = [
    { value: 'auto', label: 'Automatické', icon: '🔄' },
    { value: 'morning', label: 'Ráno', icon: '🌅' },
    { value: 'afternoon', label: 'Odpoledne', icon: '☀️' },
    { value: 'evening', label: 'Večer', icon: '🌄' },
    { value: 'night', label: 'Noc', icon: '🌙' },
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
  {ICONS[$timeOfDay]}
</button>

{#if open}
  <!-- Backdrop closes the menu on click; keyboard users close it with Escape (handled on window). -->
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="backdrop" onclick={handleBackdrop}></div>
  <div class="dropdown" role="menu">
    {#each options as opt}
      <button
        class="option"
        data-testid="theme-option"
        data-value={opt.value}
        class:active={$themePreference === opt.value}
        onclick={() => {
          themePreference.set(opt.value);
          open = false;
        }}
        role="menuitem"
      >
        <span class="option-icon">{opt.icon}</span>
        <span class="option-label">{opt.label}</span>
      </button>
    {/each}
  </div>
{/if}

<style>
  .theme-btn {
    position: fixed;
    top: 8px;
    right: 12px;
    z-index: 200;
    width: 36px;
    height: 36px;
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
    transform: scale(1.1);
    border-color: var(--blue);
  }

  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 300;
  }

  .dropdown {
    position: fixed;
    top: 52px;
    right: 12px;
    z-index: 301;
    background: color-mix(in srgb, var(--card) 85%, var(--bg) 15%);
    backdrop-filter: blur(20px);
    -webkit-backdrop-filter: blur(20px);
    border: 2px solid var(--border);
    border-radius: 14px;
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.2);
    overflow: hidden;
    min-width: 160px;
  }

  .option {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    padding: 10px 14px;
    border: none;
    background: none;
    cursor: pointer;
    font-family: 'Nunito', sans-serif;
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
    background: var(--speaking-bg);
    color: var(--purple);
    font-weight: 700;
  }

  .option-icon {
    font-size: 1.1rem;
    flex-shrink: 0;
  }
</style>
