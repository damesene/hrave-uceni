<script lang="ts">
  import type { PageProps } from './$types';
  import { gameDef } from '#lib/curriculum/games.js';
  import { routes } from '#lib/routes.js';
  import StoryIntro from '#lib/components/StoryIntro.svelte';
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
  <StoryIntro
    icon={gameDef('math', 'problems').icon}
    href={routes.math.problems(data.grade)}
    start="🧮 Začít počítat!"
  >
    Spočítej příklad z hlavy a napiš výsledek. Když se spleteš, zkus to znovu!
  </StoryIntro>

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
</div>

<style>
  .selector {
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
</style>
