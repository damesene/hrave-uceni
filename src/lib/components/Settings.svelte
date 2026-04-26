<script lang="ts">
  import { themePreference, type ThemePreference } from '$lib/stores/timeOfDay';
  import { englishMaxGame, englishMaxPexeso, englishMaxChain, ENGLISH_GAME_LIMITS, ENGLISH_PEXESO_LIMITS, ENGLISH_CHAIN_LIMITS } from '$lib/stores/game';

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

  function resetAll() {
    themePreference.set('auto');
    englishMaxGame.set(ENGLISH_GAME_LIMITS.default);
    englishMaxPexeso.set(ENGLISH_PEXESO_LIMITS.default);
    englishMaxChain.set(ENGLISH_CHAIN_LIMITS.default);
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

      <div class="section">
        <h3>🌎 Angličtina — max. počet slovíček</h3>
        <div class="setting-row">
          <span class="setting-label">Kvíz, Pravda/Lež, Výslovnost</span>
          <div class="stepper">
            <button onclick={() => englishMaxGame.update(v => Math.max(ENGLISH_GAME_LIMITS.min, v - 1))}>−</button>
            <input class="stepper-input" type="number" min={ENGLISH_GAME_LIMITS.min} max={ENGLISH_GAME_LIMITS.max}
              value={$englishMaxGame}
              onblur={(e) => { const n = parseInt((e.target as HTMLInputElement).value, 10); const v = isNaN(n) ? $englishMaxGame : Math.max(ENGLISH_GAME_LIMITS.min, Math.min(ENGLISH_GAME_LIMITS.max, n)); englishMaxGame.set(v); (e.target as HTMLInputElement).value = String(v); }}
            />
            <button onclick={() => englishMaxGame.update(v => Math.min(ENGLISH_GAME_LIMITS.max, v + 1))}>+</button>
          </div>
        </div>
        <div class="setting-row">
          <span class="setting-label">Pexeso (páry)</span>
          <div class="stepper">
            <button onclick={() => englishMaxPexeso.update(v => Math.max(ENGLISH_PEXESO_LIMITS.min, v - 1))}>−</button>
            <input class="stepper-input" type="number" min={ENGLISH_PEXESO_LIMITS.min} max={ENGLISH_PEXESO_LIMITS.max}
              value={$englishMaxPexeso}
              onblur={(e) => { const n = parseInt((e.target as HTMLInputElement).value, 10); const v = isNaN(n) ? $englishMaxPexeso : Math.max(ENGLISH_PEXESO_LIMITS.min, Math.min(ENGLISH_PEXESO_LIMITS.max, n)); englishMaxPexeso.set(v); (e.target as HTMLInputElement).value = String(v); }}
            />
            <button onclick={() => englishMaxPexeso.update(v => Math.min(ENGLISH_PEXESO_LIMITS.max, v + 1))}>+</button>
          </div>
        </div>
        <div class="setting-row">
          <span class="setting-label">Paměťový řetěz</span>
          <div class="stepper">
            <button onclick={() => englishMaxChain.update(v => Math.max(ENGLISH_CHAIN_LIMITS.min, v - 1))}>−</button>
            <input class="stepper-input" type="number" min={ENGLISH_CHAIN_LIMITS.min} max={ENGLISH_CHAIN_LIMITS.max}
              value={$englishMaxChain}
              onblur={(e) => { const n = parseInt((e.target as HTMLInputElement).value, 10); const v = isNaN(n) ? $englishMaxChain : Math.max(ENGLISH_CHAIN_LIMITS.min, Math.min(ENGLISH_CHAIN_LIMITS.max, n)); englishMaxChain.set(v); (e.target as HTMLInputElement).value = String(v); }}
            />
            <button onclick={() => englishMaxChain.update(v => Math.min(ENGLISH_CHAIN_LIMITS.max, v + 1))}>+</button>
          </div>
        </div>
      </div>

      <button class="reset-btn" onclick={resetAll}>↺ Obnovit výchozí nastavení</button>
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

  .section + .section {
    margin-top: 20px;
    padding-top: 20px;
    border-top: 1px solid var(--border);
  }

  .setting-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 10px;
  }

  .setting-row:last-child { margin-bottom: 0; }

  .setting-label {
    font-family: 'Nunito', sans-serif;
    font-size: 0.9rem;
    color: var(--text);
  }

  .stepper {
    display: flex;
    align-items: center;
    gap: 0;
    border: 2px solid var(--border);
    border-radius: 10px;
    overflow: hidden;
    flex-shrink: 0;
  }

  .stepper button {
    width: 32px;
    height: 32px;
    border: none;
    background: none;
    cursor: pointer;
    font-size: 1.1rem;
    color: var(--text);
    transition: background 0.15s;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .stepper button:hover { background: rgba(128, 128, 128, 0.12); }

  .reset-btn {
    display: block;
    width: 100%;
    margin-top: 20px;
    padding: 10px;
    border: 2px solid var(--border);
    border-radius: 12px;
    background: none;
    font-family: 'Nunito', sans-serif;
    font-size: 0.9rem;
    color: var(--text-light);
    cursor: pointer;
    transition: all 0.15s;
  }

  .reset-btn:hover {
    background: rgba(128, 128, 128, 0.1);
    color: var(--text);
    border-color: var(--text-light);
  }

  .stepper-input {
    width: 44px;
    text-align: center;
    font-family: 'Baloo 2', sans-serif;
    font-size: 1rem;
    font-weight: 700;
    color: var(--text);
    background: none;
    border: none;
    border-left: 1px solid var(--border);
    border-right: 1px solid var(--border);
    outline: none;
    padding: 4px 0;
  }

  /* Hide native number input spinners */
  .stepper-input::-webkit-outer-spin-button,
  .stepper-input::-webkit-inner-spin-button { -webkit-appearance: none; }
  .stepper-input[type=number] { -moz-appearance: textfield; appearance: textfield; }
</style>
