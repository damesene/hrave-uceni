<script lang="ts">
  import { themePreference, type ThemePreference } from '$lib/stores/timeOfDay';

  let open = $state(false);

  const options: { value: ThemePreference; label: string; icon: string }[] = [
    { value: 'auto', label: 'Automatické', icon: '🔄' },
    { value: 'morning', label: 'Ráno', icon: '🌅' },
    { value: 'afternoon', label: 'Odpoledne', icon: '☀️' },
    { value: 'evening', label: 'Večer', icon: '🌆' },
    { value: 'night', label: 'Noc', icon: '🌙' },
  ];

  let current = $state<ThemePreference>('auto');

  $effect(() => {
    const unsub = themePreference.subscribe((v) => { current = v; });
    return unsub;
  });

  function select(value: ThemePreference) {
    themePreference.set(value);
  }

  function handleBackdrop(e: MouseEvent) {
    if (e.target === e.currentTarget) open = false;
  }

  function handleKeydown(e: KeyboardEvent) {
    if (e.key === 'Escape') open = false;
  }
</script>

<svelte:window onkeydown={handleKeydown} />

<button class="settings-btn" onclick={() => open = true} aria-label="Nastavení">
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="12" cy="12" r="3"/>
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
  </svg>
</button>

{#if open}
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="backdrop" onclick={handleBackdrop} onkeydown={handleKeydown}>
    <div class="dialog" role="dialog" aria-label="Nastavení">
      <div class="dialog-header">
        <h2>⚙️ Nastavení</h2>
        <button class="close-btn" onclick={() => open = false} aria-label="Zavřít">✕</button>
      </div>

      <div class="section">
        <h3>Barevné téma</h3>
        <div class="theme-switcher">
          {#each options as opt}
            <button
              class="theme-seg"
              class:active={current === opt.value}
              onclick={() => select(opt.value)}
              title={opt.label}
            >
              {opt.icon}
            </button>
          {/each}
        </div>
      </div>

    </div>
  </div>
{/if}

<style>
  .settings-btn {
    position: fixed;
    top: 8px;
    right: 12px;
    z-index: 200;
    width: 36px;
    height: 36px;
    border: 2px solid var(--border);
    border-radius: 50%;
    background: var(--card);
    color: var(--text-light);
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: all 0.2s;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  }

  .settings-btn svg {
    width: 20px;
    height: 20px;
  }

  .settings-btn:hover {
    transform: rotate(30deg);
    border-color: var(--blue);
    color: var(--text);
  }

  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 300;
    background: rgba(0, 0, 0, 0.6);
    backdrop-filter: blur(6px);
    -webkit-backdrop-filter: blur(6px);
  }

  .dialog {
    position: fixed;
    top: 40%;
    left: 50%;
    transform: translate(-50%, -50%);
    z-index: 301;
    background: var(--card);
    border: 2px solid var(--border);
    border-radius: 20px;
    padding: 24px;
    width: calc(100% - 40px);
    max-width: 360px;
    box-shadow: 0 16px 48px rgba(0, 0, 0, 0.15);
  }

  .dialog-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 20px;
  }

  .dialog-header h2 {
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.3rem;
    color: var(--text);
  }

  .close-btn {
    width: 32px;
    height: 32px;
    border: none;
    border-radius: 50%;
    background: none;
    color: var(--text-light);
    font-size: 1.1rem;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: all 0.15s;
  }

  .close-btn:hover {
    background: rgba(128, 128, 128, 0.15);
    color: var(--text);
  }

  .section h3 {
    font-family: 'Baloo 2', sans-serif;
    font-size: 1rem;
    color: var(--text-light);
    margin-bottom: 10px;
  }

  .theme-switcher {
    display: flex;
    border: 2px solid var(--border);
    border-radius: 12px;
    overflow: hidden;
  }

  .theme-seg {
    flex: 1;
    padding: 10px 0;
    border: none;
    background: none;
    cursor: pointer;
    font-size: 1.3rem;
    transition: all 0.15s;
    border-right: 1px solid var(--border);
  }

  .theme-seg:last-child {
    border-right: none;
  }

  .theme-seg:hover {
    background: rgba(128, 128, 128, 0.1);
  }

  .theme-seg.active {
    background: var(--speaking-bg);
    box-shadow: inset 0 0 0 2px var(--purple);
  }


</style>
