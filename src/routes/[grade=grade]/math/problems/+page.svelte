<script lang="ts">
  import type { PageProps } from './$types';
  import { routes } from '#lib/routes.js';
  import { problemsMinCap, type ProblemOps } from '#lib/curriculum/settings.js';
  import { subjectSettings } from '#lib/state/settings.svelte.js';
  import SettingsPanel from '#lib/components/SettingsPanel.svelte';
  import SettingRow from '#lib/components/SettingRow.svelte';
  import Stepper from '#lib/components/Stepper.svelte';
  import MultiToggle from '#lib/components/MultiToggle.svelte';

  let { data }: PageProps = $props();
  const settings = $derived(subjectSettings(data.grade, 'math'));

  const OP_LABELS: Record<ProblemOps, string> = { add: 'Sčítání', sub: 'Odčítání', both: 'Obojí' };
  const opOptions = $derived(
    settings.def('problems-ops').options.map((value) => ({ value, label: OP_LABELS[value] })),
  );
  const ops = $derived(settings.get('problems-ops'));
  /** With addition the smallest number stops at half the largest result's limit (P11). */
  const minCap = $derived(
    problemsMinCap(
      {
        'problems-min': settings.def('problems-min'),
        'problems-result-max': settings.def('problems-result-max'),
      },
      ops,
    ),
  );
</script>

<div class="selector">
  <div class="intro">
    <div class="intro-icon">🧮</div>
    <p>Spočítej příklad z hlavy a napiš výsledek. Když se spleteš, zkus to znovu!</p>
  </div>

  <SettingsPanel>
    <SettingRow
      label="Nejmenší číslo:"
      description={ops === 'sub' ? undefined : `Se sčítáním nejvýš ${minCap}.`}
    >
      <Stepper
        testid="setting-math-problems-min"
        value={settings.get('problems-min')}
        min={settings.def('problems-min').min}
        max={minCap}
        onchange={(v) => settings.set('problems-min', v)}
      />
    </SettingRow>
    <SettingRow label="Největší číslo:">
      <Stepper
        testid="setting-math-problems-max"
        value={settings.get('problems-max')}
        min={settings.def('problems-max').min}
        max={settings.def('problems-max').max}
        onchange={(v) => settings.set('problems-max', v)}
      />
    </SettingRow>
    <SettingRow label="Největší výsledek:" description="Platí pro sčítání i odčítání.">
      <Stepper
        testid="setting-math-problems-result-max"
        value={settings.get('problems-result-max')}
        min={settings.def('problems-result-max').min}
        max={settings.def('problems-result-max').max}
        onchange={(v) => settings.set('problems-result-max', v)}
      />
    </SettingRow>
    <SettingRow label="Počítat:">
      <MultiToggle
        testid="setting-math-problems-ops"
        options={opOptions}
        value={ops}
        onchange={(v) => settings.set('problems-ops', v as ProblemOps)}
      />
    </SettingRow>
    <SettingRow label="Počet příkladů:">
      <Stepper
        testid="setting-math-problems-count"
        value={settings.get('problems-count')}
        min={settings.def('problems-count').min}
        max={settings.def('problems-count').max}
        onchange={(v) => settings.set('problems-count', v)}
      />
    </SettingRow>
  </SettingsPanel>

  <a class="btn-start" data-testid="menu-play" href={routes.math.problems(data.grade)}>
    🧮 Začít počítat!
  </a>
</div>

<style>
  .selector {
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .intro {
    background: linear-gradient(135deg, #fef3c7, #fde68a);
    border: 2px solid #fbbf24;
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
    color: #78350f;
    line-height: 1.5;
    margin: 0;
  }

  .btn-start {
    display: block;
    text-decoration: none;
    text-align: center;
    width: 100%;
    padding: 20px;
    border: none;
    border-radius: 18px;
    background: linear-gradient(135deg, #fbbf24, #d97706);
    color: white;
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.3rem;
    font-weight: 700;
    cursor: pointer;
    transition: all 0.2s;
    box-shadow: 0 6px 20px rgba(217, 119, 6, 0.35);
  }

  .btn-start:hover {
    transform: translateY(-3px);
    box-shadow: 0 10px 28px rgba(217, 119, 6, 0.45);
  }
  .btn-start:active {
    transform: scale(0.97);
  }
</style>
