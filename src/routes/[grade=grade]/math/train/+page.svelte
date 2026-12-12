<script lang="ts">
  import type { PageProps } from './$types';
  import { gameDef } from '#lib/curriculum/games.js';
  import { routes } from '#lib/routes.js';
  import StoryIntro from '#lib/components/StoryIntro.svelte';
  import { subjectSettings } from '#lib/state/settings.svelte.js';
  import SettingsPanel from '#lib/components/SettingsPanel.svelte';
  import SettingRow from '#lib/components/SettingRow.svelte';
  import Stepper from '#lib/components/Stepper.svelte';

  let { data }: PageProps = $props();
  const settings = $derived(subjectSettings(data.grade, 'math'));
</script>

<div class="selector">
  <StoryIntro
    icon={gameDef('math', 'train').icon}
    href={routes.math.train(data.grade)}
    start="🚂 Začít jízdu!"
  >
    Strojvůdce Lokotka veze zvířátka domů, ale na trati se dějí různé nehody. Spočítej, kolik vagónů
    zbylo, a pomoz vlaku dorazit do cíle!
  </StoryIntro>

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
</div>

<style>
  .selector {
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
</style>
