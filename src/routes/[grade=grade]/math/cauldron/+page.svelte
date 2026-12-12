<script lang="ts">
  import type { PageProps } from './$types';
  import { gameDef } from '#lib/curriculum/games.js';
  import { routes } from '#lib/routes.js';
  import StoryIntro from '#lib/components/StoryIntro.svelte';
  import { subjectSettings } from '#lib/state/settings.svelte.js';
  import type { CauldronIngredientCount } from '#lib/curriculum/settings.js';
  import SettingsPanel from '#lib/components/SettingsPanel.svelte';
  import SettingRow from '#lib/components/SettingRow.svelte';
  import Stepper from '#lib/components/Stepper.svelte';
  import MultiToggle from '#lib/components/MultiToggle.svelte';

  let { data }: PageProps = $props();
  const settings = $derived(subjectSettings(data.grade, 'math'));

  const ingOptions = $derived(
    settings
      .def('cauldron-ings')
      .options.map((value) => ({ value, label: value === 0 ? 'vše' : String(value) })),
  );

  /** Shown and read aloud on tap. */
  const STORY =
    'Zákazníci přicházejí do tvé věže a chtějí uvařit kouzelné lektvary. Spočítej, kolik chybějící přísady musíš přidat do kotlíku!';
</script>

<div class="selector">
  <StoryIntro
    icon={gameDef('math', 'cauldron').icon}
    href={routes.math.cauldron(data.grade)}
    start="🔮 Začít vařit!"
    read={STORY}
  >
    {STORY}
  </StoryIntro>

  <SettingsPanel>
    <SettingRow label="Čísla do:">
      <Stepper
        testid="setting-math-cauldron-max"
        value={settings.get('cauldron-max')}
        min={settings.def('cauldron-max').min}
        max={settings.def('cauldron-max').max}
        onchange={(v) => settings.set('cauldron-max', v)}
      />
    </SettingRow>
    <SettingRow label="Počet kol:">
      <Stepper
        testid="setting-math-cauldron-count"
        value={settings.get('cauldron-count')}
        min={settings.def('cauldron-count').min}
        max={settings.def('cauldron-count').max}
        onchange={(v) => settings.set('cauldron-count', v)}
      />
    </SettingRow>
    <SettingRow label="Počet přísad v receptu:">
      <MultiToggle
        testid="setting-math-cauldron-ings"
        options={ingOptions}
        value={settings.get('cauldron-ings')}
        onchange={(v) => settings.set('cauldron-ings', v as CauldronIngredientCount)}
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
