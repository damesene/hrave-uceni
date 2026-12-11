<script lang="ts">
  import { goto } from '$app/navigation';
  import {
    mathUrl,
    mathLearnMax,
    MATH_LEARN_MAX_LIMITS,
    mathLearnCount,
    MATH_LEARN_COUNT_LIMITS,
  } from '#lib/stores/math.js';
  import SettingsPanel from '#lib/components/SettingsPanel.svelte';
  import SettingRow from '#lib/components/SettingRow.svelte';
  import Stepper from '#lib/components/Stepper.svelte';
</script>

<div class="menu">
  <SettingsPanel>
    <SettingRow label="Maximální číslo:">
      <Stepper
        testid="setting-math-learn-max"
        value={$mathLearnMax}
        min={MATH_LEARN_MAX_LIMITS.min}
        max={MATH_LEARN_MAX_LIMITS.max}
        onchange={(v) => mathLearnMax.set(v)}
      />
    </SettingRow>
    <SettingRow label="Počet příkladů:">
      <Stepper
        testid="setting-math-learn-count"
        value={$mathLearnCount}
        min={MATH_LEARN_COUNT_LIMITS.min}
        max={MATH_LEARN_COUNT_LIMITS.max}
        onchange={(v) => mathLearnCount.set(v)}
      />
    </SettingRow>
  </SettingsPanel>

  <div class="mode-grid">
    <button
      class="mode-btn addition"
      data-testid="menu-addition"
      onclick={() => goto(mathUrl('learn', 'addition'))}
    >
      <div class="mode-icon">➕</div>
      <div class="mode-name">Sčítání</div>
      <small>Spočítej tečky dohromady</small>
    </button>
    <button
      class="mode-btn subtraction"
      data-testid="menu-subtraction"
      onclick={() => goto(mathUrl('learn', 'subtraction'))}
    >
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

  .mode-btn:hover {
    transform: translateY(-3px);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
  }
  .mode-btn:active {
    transform: scale(0.96);
  }

  .mode-btn.addition {
    background: linear-gradient(135deg, #5ba88a, #7fbfa6);
  }
  .mode-btn.subtraction {
    background: linear-gradient(135deg, #d4726b, #e09a95);
  }

  .mode-icon {
    font-size: 2.5rem;
    margin-bottom: 4px;
  }
  .mode-name {
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.3rem;
    font-weight: 700;
  }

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
    .mode-btn {
      padding: 16px 12px;
    }
    .mode-icon {
      font-size: 2rem;
    }
  }
</style>
