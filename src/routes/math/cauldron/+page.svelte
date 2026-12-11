<script lang="ts">
  import { goto } from '$app/navigation';
  import {
    mathUrl,
    mathCauldronMax,
    MATH_CAULDRON_MAX_LIMITS,
    mathCauldronCount,
    MATH_CAULDRON_COUNT_LIMITS,
    mathCauldronIngFilter,
    type MathCauldronIngFilter,
  } from '#lib/stores/math.js';
  import SettingsPanel from '#lib/components/SettingsPanel.svelte';
  import SettingRow from '#lib/components/SettingRow.svelte';
  import Stepper from '#lib/components/Stepper.svelte';
  import MultiToggle from '#lib/components/MultiToggle.svelte';

  const ING_OPTIONS: { value: MathCauldronIngFilter; label: string }[] = [
    { value: 0, label: 'vše' },
    { value: 2, label: '2' },
    { value: 3, label: '3' },
    { value: 4, label: '4' },
  ];
</script>

<div class="selector">
  <div class="intro">
    <div class="intro-icon">🧙</div>
    <p>
      Zákazníci přicházejí do tvé věže a chtějí uvařit kouzelné lektvary. Spočítej, kolik chybějící
      přísady musíš přidat do kotlíku!
    </p>
  </div>

  <SettingsPanel>
    <SettingRow label="Čísla do:">
      <Stepper
        testid="setting-math-cauldron-max"
        value={$mathCauldronMax}
        min={MATH_CAULDRON_MAX_LIMITS.min}
        max={MATH_CAULDRON_MAX_LIMITS.max}
        onchange={(v) => mathCauldronMax.set(v)}
      />
    </SettingRow>
    <SettingRow label="Počet kol:">
      <Stepper
        testid="setting-math-cauldron-count"
        value={$mathCauldronCount}
        min={MATH_CAULDRON_COUNT_LIMITS.min}
        max={MATH_CAULDRON_COUNT_LIMITS.max}
        onchange={(v) => mathCauldronCount.set(v)}
      />
    </SettingRow>
    <SettingRow label="Počet přísad v receptu:">
      <MultiToggle
        testid="setting-math-cauldron-ings"
        options={ING_OPTIONS}
        value={$mathCauldronIngFilter}
        onchange={(v) => mathCauldronIngFilter.set(v as MathCauldronIngFilter)}
      />
    </SettingRow>
  </SettingsPanel>

  <button
    class="btn-start"
    data-testid="menu-play"
    onclick={() => goto(mathUrl('cauldron', 'play'))}
  >
    🔮 Začít vařit!
  </button>
</div>

<style>
  .selector {
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .intro {
    background: linear-gradient(135deg, #f5f3ff, #ede9fe);
    border: 2px solid #c4b5fd;
    border-radius: 18px;
    padding: 18px 20px;
    display: flex;
    align-items: flex-start;
    gap: 14px;
  }

  .intro-icon {
    font-size: 2.4rem;
    flex-shrink: 0;
    line-height: 1;
  }

  .intro p {
    font-size: 0.95rem;
    font-weight: 600;
    color: #4c1d95;
    line-height: 1.5;
    margin: 0;
  }

  .btn-start {
    width: 100%;
    padding: 20px;
    border: none;
    border-radius: 18px;
    background: linear-gradient(135deg, #a78bfa, #7c3aed);
    color: white;
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.3rem;
    font-weight: 700;
    cursor: pointer;
    transition: all 0.2s;
    box-shadow: 0 6px 20px rgba(124, 58, 237, 0.35);
  }

  .btn-start:hover {
    transform: translateY(-3px);
    box-shadow: 0 10px 28px rgba(124, 58, 237, 0.45);
  }
  .btn-start:active {
    transform: scale(0.97);
  }
</style>
