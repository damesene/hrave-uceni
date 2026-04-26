<script lang="ts">
  import { goto } from '$app/navigation';
  import {
    mathUrl,
    mathPyramidMax, MATH_PYRAMID_LIMITS,
    mathPyramidDifficulty, MATH_PYRAMID_DIFFICULTY_LIMITS,
    mathPyramidNoDuplicates,
  } from '$lib/stores/math';

  const DIFFICULTY_LABELS = [
    'Jen spodní patro',
    '1 číslo ve 2. patře',
    '2 čísla ve 2. patře',
    'Celé 2. patro',
    'Až do 3. patra',
    'Libovolná patra',
  ];
</script>

<div class="selector">
  <div class="max-row">
    <span class="max-label">Maximální číslo:</span>
    <div class="stepper">
      <button onclick={() => mathPyramidMax.update(v => Math.max(MATH_PYRAMID_LIMITS.min, v - 1))}>−</button>
      <input
        class="stepper-input"
        type="number"
        min={MATH_PYRAMID_LIMITS.min}
        max={MATH_PYRAMID_LIMITS.max}
        value={$mathPyramidMax}
        onblur={(e) => {
          const n = parseInt((e.target as HTMLInputElement).value, 10);
          const v = isNaN(n) ? $mathPyramidMax : Math.max(MATH_PYRAMID_LIMITS.min, Math.min(MATH_PYRAMID_LIMITS.max, n));
          mathPyramidMax.set(v);
          (e.target as HTMLInputElement).value = String(v);
        }}
      />
      <button onclick={() => mathPyramidMax.update(v => Math.min(MATH_PYRAMID_LIMITS.max, v + 1))}>+</button>
    </div>
  </div>

  <div class="max-row">
    <div class="difficulty-label-group">
      <span class="max-label">Obtížnost:</span>
      <span class="difficulty-desc">{DIFFICULTY_LABELS[$mathPyramidDifficulty]}</span>
    </div>
    <div class="stepper">
      <button onclick={() => mathPyramidDifficulty.update(v => Math.max(MATH_PYRAMID_DIFFICULTY_LIMITS.min, v - 1))}>−</button>
      <input
        class="stepper-input"
        type="number"
        min={MATH_PYRAMID_DIFFICULTY_LIMITS.min}
        max={MATH_PYRAMID_DIFFICULTY_LIMITS.max}
        value={$mathPyramidDifficulty}
        onblur={(e) => {
          const n = parseInt((e.target as HTMLInputElement).value, 10);
          const v = isNaN(n) ? $mathPyramidDifficulty : Math.max(MATH_PYRAMID_DIFFICULTY_LIMITS.min, Math.min(MATH_PYRAMID_DIFFICULTY_LIMITS.max, n));
          mathPyramidDifficulty.set(v);
          (e.target as HTMLInputElement).value = String(v);
        }}
      />
      <button onclick={() => mathPyramidDifficulty.update(v => Math.min(MATH_PYRAMID_DIFFICULTY_LIMITS.max, v + 1))}>+</button>
    </div>
  </div>

  <div class="max-row">
    <div class="difficulty-label-group">
      <span class="max-label">Bez opakování 0 a 1:</span>
      <span class="difficulty-desc">0 a 1 se v základně neopakují</span>
    </div>
    <label class="switch">
      <input
        type="checkbox"
        checked={$mathPyramidNoDuplicates}
        onchange={() => mathPyramidNoDuplicates.update(v => !v)}
      />
      <span class="slider"></span>
    </label>
  </div>

  <div class="type-grid">
    <button class="type-card addition" onclick={() => goto(mathUrl('pyramids', 'addition'))}>
      <div class="type-icon">➕</div>
      <div class="type-name">Sčítací</div>
      <small>Doplň pyramidu odspoda nahoru</small>
    </button>
    <button class="type-card subtraction" onclick={() => goto(mathUrl('pyramids', 'subtraction'))}>
      <div class="type-icon">➖</div>
      <div class="type-name">Odcítací</div>
      <small>Doplň pyramidu shora dolů</small>
    </button>
  </div>
</div>

<style>
  .selector { width: 100%; }

  .max-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    background: var(--card);
    border: 2px solid var(--border);
    border-radius: 16px;
    padding: 14px 18px;
    margin-bottom: 20px;
    box-shadow: 0 2px 8px rgba(0,0,0,0.05);
  }

  .max-label {
    font-family: 'Nunito', sans-serif;
    font-size: 1rem;
    font-weight: 600;
    color: var(--text);
  }

  .difficulty-label-group {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .difficulty-desc {
    font-family: 'Nunito', sans-serif;
    font-size: 0.8rem;
    color: var(--text-light);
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
  }

  .stepper button:hover { background: rgba(128, 128, 128, 0.12); }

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

  .switch {
    position: relative;
    display: inline-block;
    width: 52px;
    height: 28px;
    flex-shrink: 0;
  }

  .switch input { opacity: 0; width: 0; height: 0; }

  .slider {
    position: absolute;
    inset: 0;
    background: var(--border);
    border-radius: 28px;
    cursor: pointer;
    transition: background 0.2s;
  }

  .slider::before {
    content: '';
    position: absolute;
    width: 20px;
    height: 20px;
    left: 4px;
    top: 4px;
    background: white;
    border-radius: 50%;
    transition: transform 0.2s;
    box-shadow: 0 1px 4px rgba(0,0,0,0.2);
  }

  .switch input:checked + .slider { background: var(--green); }
  .switch input:checked + .slider::before { transform: translateX(24px); }

  .type-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }

  .type-card {
    border: 3px solid transparent;
    border-radius: 18px;
    padding: 28px 12px;
    text-align: center;
    cursor: pointer;
    transition: all 0.2s;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.08);
    font-family: inherit;
    color: white;
  }

  .type-card:hover  { transform: translateY(-3px); box-shadow: 0 8px 24px rgba(0,0,0,0.15); }
  .type-card:active { transform: scale(0.96); }

  .type-card.addition    { background: linear-gradient(135deg, #5BA88A, #7FBFA6); }
  .type-card.subtraction { background: linear-gradient(135deg, #D4726B, #E09A95); }

  .type-icon { font-size: 2.5rem; margin-bottom: 8px; }
  .type-name { font-family: 'Baloo 2', sans-serif; font-size: 1.2rem; font-weight: 700; }

  .type-card small {
    display: block;
    font-size: 0.8rem;
    opacity: 0.9;
    margin-top: 4px;
  }

  @media (max-width: 500px) {
    .type-card { padding: 20px 8px; }
    .type-icon { font-size: 2rem; }
  }
</style>
