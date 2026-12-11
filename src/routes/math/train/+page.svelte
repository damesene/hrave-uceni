<script lang="ts">
  import { goto } from '$app/navigation';
  import {
    mathUrl,
    mathTrainMax,
    MATH_TRAIN_MAX_LIMITS,
    mathTrainMin,
    MATH_TRAIN_MIN_LIMITS,
    mathTrainCount,
    MATH_TRAIN_COUNT_LIMITS,
  } from '#lib/stores/math.js';
  import SettingsPanel from '#lib/components/SettingsPanel.svelte';
  import SettingRow from '#lib/components/SettingRow.svelte';
  import Stepper from '#lib/components/Stepper.svelte';
</script>

<div class="selector">
  <div class="intro">
    <div class="intro-icon">🚂</div>
    <p>
      Strojvůdce Lokotka veze zvířátka domů, ale na trati se dějí různé nehody. Spočítej, kolik
      vagónů zbylo, a pomoz vlaku dorazit do cíle!
    </p>
  </div>

  <SettingsPanel>
    <SettingRow label="Minimální počet vagónů:">
      <Stepper
        testid="setting-math-train-min"
        value={$mathTrainMin}
        min={MATH_TRAIN_MIN_LIMITS.min}
        max={MATH_TRAIN_MIN_LIMITS.max}
        onchange={(v) => {
          mathTrainMin.set(v);
          if (v > $mathTrainMax) mathTrainMax.set(Math.min(MATH_TRAIN_MAX_LIMITS.max, v));
        }}
      />
    </SettingRow>
    <SettingRow label="Maximální počet vagónů:">
      <Stepper
        testid="setting-math-train-max"
        value={$mathTrainMax}
        min={MATH_TRAIN_MAX_LIMITS.min}
        max={MATH_TRAIN_MAX_LIMITS.max}
        onchange={(v) => {
          mathTrainMax.set(v);
          if (v < $mathTrainMin) mathTrainMin.set(Math.max(MATH_TRAIN_MIN_LIMITS.min, v));
        }}
      />
    </SettingRow>
    <SettingRow label="Počet zastávek:">
      <Stepper
        testid="setting-math-train-count"
        value={$mathTrainCount}
        min={MATH_TRAIN_COUNT_LIMITS.min}
        max={MATH_TRAIN_COUNT_LIMITS.max}
        onchange={(v) => mathTrainCount.set(v)}
      />
    </SettingRow>
  </SettingsPanel>

  <button class="btn-start" data-testid="menu-play" onclick={() => goto(mathUrl('train', 'play'))}>
    🚂 Vyrazit na trať!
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
    background: linear-gradient(135deg, #dbeafe, #bfdbfe);
    border: 2px solid #93c5fd;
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
    color: #1e3a8a;
    line-height: 1.5;
    margin: 0;
  }

  .btn-start {
    width: 100%;
    padding: 20px;
    border: none;
    border-radius: 18px;
    background: linear-gradient(135deg, #60a5fa, #2563eb);
    color: white;
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.3rem;
    font-weight: 700;
    cursor: pointer;
    transition: all 0.2s;
    box-shadow: 0 6px 20px rgba(37, 99, 235, 0.35);
  }

  .btn-start:hover {
    transform: translateY(-3px);
    box-shadow: 0 10px 28px rgba(37, 99, 235, 0.45);
  }
  .btn-start:active {
    transform: scale(0.97);
  }
</style>
