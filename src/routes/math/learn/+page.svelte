<script lang="ts">
  import { goto } from '$app/navigation';
  import {
    mathUrl,
    mathLearnMax, MATH_LEARN_MAX_LIMITS,
    mathLearnCount, MATH_LEARN_COUNT_LIMITS,
  } from '$lib/stores/math';
</script>

<div class="menu">
  <div class="settings">
    <div class="setting-row">
      <span class="setting-label">Maximální číslo:</span>
      <div class="stepper">
        <button onclick={() => mathLearnMax.update(v => Math.max(MATH_LEARN_MAX_LIMITS.min, v - 1))}>−</button>
        <input
          class="stepper-input"
          type="number"
          min={MATH_LEARN_MAX_LIMITS.min}
          max={MATH_LEARN_MAX_LIMITS.max}
          value={$mathLearnMax}
          onblur={(e) => {
            const n = parseInt((e.target as HTMLInputElement).value, 10);
            const v = isNaN(n) ? $mathLearnMax : Math.max(MATH_LEARN_MAX_LIMITS.min, Math.min(MATH_LEARN_MAX_LIMITS.max, n));
            mathLearnMax.set(v);
            (e.target as HTMLInputElement).value = String(v);
          }}
        />
        <button onclick={() => mathLearnMax.update(v => Math.min(MATH_LEARN_MAX_LIMITS.max, v + 1))}>+</button>
      </div>
    </div>

    <div class="setting-row">
      <span class="setting-label">Počet příkladů:</span>
      <div class="stepper">
        <button onclick={() => mathLearnCount.update(v => Math.max(MATH_LEARN_COUNT_LIMITS.min, v - 1))}>−</button>
        <input
          class="stepper-input"
          type="number"
          min={MATH_LEARN_COUNT_LIMITS.min}
          max={MATH_LEARN_COUNT_LIMITS.max}
          value={$mathLearnCount}
          onblur={(e) => {
            const n = parseInt((e.target as HTMLInputElement).value, 10);
            const v = isNaN(n) ? $mathLearnCount : Math.max(MATH_LEARN_COUNT_LIMITS.min, Math.min(MATH_LEARN_COUNT_LIMITS.max, n));
            mathLearnCount.set(v);
            (e.target as HTMLInputElement).value = String(v);
          }}
        />
        <button onclick={() => mathLearnCount.update(v => Math.min(MATH_LEARN_COUNT_LIMITS.max, v + 1))}>+</button>
      </div>
    </div>
  </div>

  <div class="mode-grid">
    <button class="mode-btn addition" onclick={() => goto(mathUrl('learn', 'addition'))}>
      <div class="mode-icon">➕</div>
      <div class="mode-name">Sčítání</div>
      <small>Spočítej tečky dohromady</small>
    </button>
    <button class="mode-btn subtraction" onclick={() => goto(mathUrl('learn', 'subtraction'))}>
      <div class="mode-icon">➖</div>
      <div class="mode-name">Odčítání</div>
      <small>Spočítej zbývající tečky</small>
    </button>
  </div>
</div>

<style>
  .menu {
    display: flex;
    flex-direction: column;
    gap: 12px;
    width: 100%;
  }

  .settings {
    display: flex;
    flex-direction: column;
    gap: 10px;
    margin-bottom: 4px;
  }

  .setting-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    background: var(--card);
    border: 2px solid var(--border);
    border-radius: 16px;
    padding: 14px 18px;
    box-shadow: 0 2px 8px rgba(0,0,0,0.05);
  }

  .setting-label {
    font-family: 'Nunito', sans-serif;
    font-size: 1rem;
    font-weight: 600;
    color: var(--text);
  }

  .stepper {
    display: flex;
    align-items: center;
    border: 2px solid var(--border);
    border-radius: 10px;
    overflow: hidden;
  }

  .stepper button {
    width: 36px;
    height: 36px;
    border: none;
    background: none;
    cursor: pointer;
    font-size: 1.2rem;
    color: var(--text);
    transition: background 0.15s;
    font-family: inherit;
  }

  .stepper button:hover { background: rgba(128,128,128,0.12); }

  .stepper-input {
    width: 52px;
    text-align: center;
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.1rem;
    font-weight: 700;
    color: var(--text);
    background: none;
    border: none;
    border-left: 1px solid var(--border);
    border-right: 1px solid var(--border);
    outline: none;
    padding: 4px 0;
  }

  .stepper-input::-webkit-outer-spin-button,
  .stepper-input::-webkit-inner-spin-button { -webkit-appearance: none; }
  .stepper-input[type=number] { -moz-appearance: textfield; appearance: textfield; }

  /* Mode buttons — mirrors GameMenu style */
  .mode-btn {
    border: 3px solid transparent;
    border-radius: 18px;
    padding: 20px 16px;
    text-align: center;
    cursor: pointer;
    transition: all 0.2s;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.05);
    font-family: inherit;
    color: white;
    width: 100%;
  }

  .mode-btn:hover  { transform: translateY(-3px); box-shadow: 0 8px 24px rgba(0,0,0,0.12); }
  .mode-btn:active { transform: scale(0.96); }

  .mode-btn.addition    { background: linear-gradient(135deg, #5BA88A, #7FBFA6); }
  .mode-btn.subtraction { background: linear-gradient(135deg, #D4726B, #E09A95); }

  .mode-icon { font-size: 2.5rem; margin-bottom: 4px; }
  .mode-name { font-family: 'Baloo 2', sans-serif; font-size: 1.3rem; font-weight: 700; }

  .mode-btn small {
    display: block;
    font-family: 'Nunito', sans-serif;
    font-size: 0.85rem;
    font-weight: 400;
    opacity: 0.9;
    margin-top: 2px;
  }

  .mode-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 12px;
  }

  @media (max-width: 500px) {
    .mode-btn { padding: 16px 12px; }
    .mode-icon { font-size: 2rem; }
  }
</style>
