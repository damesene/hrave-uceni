<script lang="ts">
  import type { PageProps } from './$types';
  import MenuCard from '#lib/components/MenuCard.svelte';
  import { KIND_ICONS } from '#lib/curriculum/games.js';
  import { gradeVariants } from '#lib/curriculum/index.js';
  import { routes } from '#lib/routes.js';
  import { cardStars } from '#lib/state/shown-progress.js';
  import { subjectSettings } from '#lib/state/settings.svelte.js';
  import SettingsPanel from '#lib/components/SettingsPanel.svelte';
  import SettingRow from '#lib/components/SettingRow.svelte';
  import Stepper from '#lib/components/Stepper.svelte';

  let { data }: PageProps = $props();
  const settings = $derived(subjectSettings(data.grade, 'math'));

  /** The variants this grade enables (D6). */
  const variants = $derived(gradeVariants(data.grade, 'math', 'learn'));
</script>

<div class="menu">
  <div class="menu-grid">
    {#if variants.includes('addition')}
      <MenuCard
        href={routes.math.learn(data.grade, 'addition')}
        icon={KIND_ICONS.addition}
        name="Sčítání"
        description="Spočítej tečky dohromady"
        testid="menu-addition"
        stars={cardStars(data.grade, 'math:learn', ['addition'])}
      />
    {/if}
    {#if variants.includes('subtraction')}
      <MenuCard
        href={routes.math.learn(data.grade, 'subtraction')}
        icon={KIND_ICONS.subtraction}
        name="Odčítání"
        description="Spočítej zbývající tečky"
        testid="menu-subtraction"
        stars={cardStars(data.grade, 'math:learn', ['subtraction'])}
      />
    {/if}
  </div>

  <SettingsPanel>
    <SettingRow label="Maximální číslo:">
      <Stepper
        testid="setting-math-learn-max"
        value={settings.get('learn-max')}
        min={settings.def('learn-max').min}
        max={settings.def('learn-max').max}
        onchange={(v) => settings.set('learn-max', v)}
      />
    </SettingRow>
    <SettingRow label="Počet příkladů:">
      <Stepper
        testid="setting-math-learn-count"
        value={settings.get('learn-count')}
        min={settings.def('learn-count').min}
        max={settings.def('learn-count').max}
        onchange={(v) => settings.set('learn-count', v)}
      />
    </SettingRow>
  </SettingsPanel>
</div>

<style>
  /* The cards first: opening the settings never pushes them down. */
  .menu {
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
</style>
