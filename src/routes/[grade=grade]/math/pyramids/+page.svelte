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
  import Switch from '#lib/components/Switch.svelte';

  let { data }: PageProps = $props();
  const settings = $derived(subjectSettings(data.grade, 'math'));

  /** The variants this grade enables (D6). */
  const variants = $derived(gradeVariants(data.grade, 'math', 'pyramids'));

  const DIFFICULTY_LABELS = [
    'Jen spodní patro',
    '1 číslo ve 2. patře',
    '2 čísla ve 2. patře',
    'Celé 2. patro',
    'Až do 3. patra',
    'Libovolná patra',
  ];
</script>

<div class="menu">
  <div class="menu-grid">
    {#if variants.includes('addition')}
      <MenuCard
        href={routes.math.pyramid(data.grade, 'addition')}
        icon={KIND_ICONS.addition}
        name="Sčítání"
        description="Doplň pyramidu odspoda nahoru"
        testid="menu-addition"
        stars={cardStars(data.grade, 'math:pyramids', ['addition'])}
      />
    {/if}
    {#if variants.includes('subtraction')}
      <MenuCard
        href={routes.math.pyramid(data.grade, 'subtraction')}
        icon={KIND_ICONS.subtraction}
        name="Odčítání"
        description="Doplň pyramidu shora dolů"
        testid="menu-subtraction"
        stars={cardStars(data.grade, 'math:pyramids', ['subtraction'])}
      />
    {/if}
    {#if variants.includes('mixed')}
      <MenuCard
        href={routes.math.pyramid(data.grade, 'mixed')}
        icon={KIND_ICONS.mixed}
        name="Smíšená"
        description="Náhodně sčítání i odčítání"
        testid="menu-mixed"
        stars={cardStars(data.grade, 'math:pyramids', ['mixed'])}
      />
    {/if}
  </div>

  <SettingsPanel>
    <SettingRow label="Maximální číslo:">
      <Stepper
        testid="setting-math-pyramid-max"
        value={settings.get('pyramid-max')}
        min={settings.def('pyramid-max').min}
        max={settings.def('pyramid-max').max}
        onchange={(v) => settings.set('pyramid-max', v)}
      />
    </SettingRow>
    <SettingRow label="Počet pyramid:">
      <Stepper
        testid="setting-math-pyramid-count"
        value={settings.get('pyramid-count')}
        min={settings.def('pyramid-count').min}
        max={settings.def('pyramid-count').max}
        onchange={(v) => settings.set('pyramid-count', v)}
      />
    </SettingRow>
    <SettingRow
      label="Obtížnost:"
      description={DIFFICULTY_LABELS[settings.get('pyramid-difficulty')]}
    >
      <Stepper
        testid="setting-math-pyramid-difficulty"
        value={settings.get('pyramid-difficulty')}
        min={settings.def('pyramid-difficulty').min}
        max={settings.def('pyramid-difficulty').max}
        onchange={(v) => settings.set('pyramid-difficulty', v)}
      />
    </SettingRow>
    <SettingRow label="Bez opakování 0 a 1:" description="0 a 1 se v základně neopakují">
      <Switch
        testid="setting-math-pyramid-no-duplicates"
        label="Bez opakování 0 a 1"
        checked={settings.get('pyramid-no-duplicates')}
        onchange={(v) => settings.set('pyramid-no-duplicates', v)}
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
