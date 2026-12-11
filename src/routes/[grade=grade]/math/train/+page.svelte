<script lang="ts">
  import type { PageProps } from './$types';
  import { goto } from '$app/navigation';
  import { routes } from '#lib/routes.js';
  import { subjectSettings } from '#lib/state/settings.svelte.js';
  import SettingsPanel from '#lib/components/SettingsPanel.svelte';
  import SettingRow from '#lib/components/SettingRow.svelte';
  import Stepper from '#lib/components/Stepper.svelte';

  let { data }: PageProps = $props();
  const settings = $derived(subjectSettings(data.grade, 'math'));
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
        value={settings.get('train-min')}
        min={settings.def('train-min').min}
        max={settings.def('train-min').max}
        onchange={(v) => {
          settings.set('train-min', v);
        }}
      />
    </SettingRow>
    <SettingRow label="Maximální počet vagónů:">
      <Stepper
        testid="setting-math-train-max"
        value={settings.get('train-max')}
        min={settings.def('train-max').min}
        max={settings.def('train-max').max}
        onchange={(v) => {
          settings.set('train-max', v);
        }}
      />
    </SettingRow>
    <SettingRow label="Počet zastávek:">
      <Stepper
        testid="setting-math-train-count"
        value={settings.get('train-count')}
        min={settings.def('train-count').min}
        max={settings.def('train-count').max}
        onchange={(v) => settings.set('train-count', v)}
      />
    </SettingRow>
  </SettingsPanel>

  <button
    class="btn-start"
    data-testid="menu-play"
    onclick={() => goto(routes.math.train(data.grade))}
  >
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
