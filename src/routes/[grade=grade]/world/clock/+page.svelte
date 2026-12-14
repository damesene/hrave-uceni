<script lang="ts">
  import type { PageProps } from './$types';
  import MenuCard from '#lib/components/MenuCard.svelte';
  import { KIND_ICONS, KIND_NAMES } from '#lib/curriculum/games.js';
  import { gradeVariants } from '#lib/curriculum/index.js';
  import type { WorldSettings } from '#lib/curriculum/settings.js';
  import type { SettingValue } from '#lib/curriculum/types.js';
  import { routes } from '#lib/routes.js';
  import { cardStars } from '#lib/state/shown-progress.js';
  import { subjectSettings } from '#lib/state/settings.svelte.js';
  import MultiToggle from '#lib/components/MultiToggle.svelte';
  import SettingsPanel from '#lib/components/SettingsPanel.svelte';
  import SettingRow from '#lib/components/SettingRow.svelte';
  import Stepper from '#lib/components/Stepper.svelte';
  import Switch from '#lib/components/Switch.svelte';

  let { data }: PageProps = $props();
  const settings = $derived(subjectSettings(data.grade, 'world'));

  /** The faces this grade enables (D6). */
  const variants = $derived(gradeVariants(data.grade, 'world', 'clock'));

  type Direction = SettingValue<WorldSettings['clock-direction']>;
  type Precision = SettingValue<WorldSettings['clock-precision']>;
  type Wording = SettingValue<WorldSettings['clock-wording']>;

  const DIRECTIONS: Record<Direction, { label: string; description: string }> = {
    'to-clock': { label: 'Nastavit', description: 'Přečti čas a nastav hodiny' },
    'to-words': { label: 'Napsat', description: 'Podívej se na hodiny a napiš čas' },
    mixed: { label: 'Obojí', description: 'Každé kolo náhodně' },
  };

  const PRECISIONS: Record<Precision, { label: string; description: string }> = {
    60: { label: 'celé', description: 'Jen celé hodiny' },
    30: { label: 'půl', description: 'Celé hodiny a půlhodiny' },
    15: { label: 'čtvrt', description: 'Po čtvrthodinách' },
    5: { label: '5 min', description: 'Po pěti minutách' },
  };

  const WORDINGS: Record<Wording, { label: string; description: string }> = {
    minutes: { label: 'hodiny a minuty', description: '7 hodin 15 minut' },
    quarters: {
      label: 'čtvrt, půl, tři čtvrtě',
      description: 'čtvrt na 8, půl 8, tři čtvrtě na 8',
    },
  };

  const directionOptions = $derived(
    settings
      .def('clock-direction')
      .options.map((value) => ({ value, label: DIRECTIONS[value].label })),
  );
  const precisionOptions = $derived(
    settings
      .def('clock-precision')
      .options.map((value) => ({ value, label: PRECISIONS[value].label })),
  );
  const wordingOptions = $derived(
    settings.def('clock-wording').options.map((value) => ({ value, label: WORDINGS[value].label })),
  );
</script>

<div class="menu">
  <div class="menu-grid">
    {#if variants.includes('digital')}
      <MenuCard
        href={routes.world.clock(data.grade, 'digital')}
        icon={KIND_ICONS.digital}
        name={KIND_NAMES.digital}
        description="Hodiny s čísly, od rána do noci"
        testid="menu-digital"
        stars={cardStars(data.grade, 'world:clock', ['digital'])}
      />
    {/if}
    {#if variants.includes('analog')}
      <MenuCard
        href={routes.world.clock(data.grade, 'analog')}
        icon={KIND_ICONS.analog}
        name={KIND_NAMES.analog}
        description="Hodiny s ručičkami"
        testid="menu-analog"
        stars={cardStars(data.grade, 'world:clock', ['analog'])}
      />
    {/if}
  </div>

  <SettingsPanel>
    <SettingRow label="Úkol:" description={DIRECTIONS[settings.get('clock-direction')].description}>
      <MultiToggle
        testid="setting-world-clock-direction"
        options={directionOptions}
        value={settings.get('clock-direction')}
        onchange={(v) => settings.set('clock-direction', v as Direction)}
      />
    </SettingRow>
    <SettingRow
      label="Přesnost:"
      description={PRECISIONS[settings.get('clock-precision')].description}
    >
      <MultiToggle
        testid="setting-world-clock-precision"
        options={precisionOptions}
        value={settings.get('clock-precision')}
        onchange={(v) => settings.set('clock-precision', v as Precision)}
      />
    </SettingRow>
    <SettingRow
      label="Zápis času:"
      description={WORDINGS[settings.get('clock-wording')].description}
    >
      <MultiToggle
        testid="setting-world-clock-wording"
        options={wordingOptions}
        value={settings.get('clock-wording')}
        onchange={(v) => settings.set('clock-wording', v as Wording)}
      />
    </SettingRow>
    <SettingRow
      label="Hodinová ručička se posouvá s minutovou:"
      description={settings.get('clock-hour-follows')
        ? 'Jako na opravdových hodinách'
        : 'Ukazuje přesně na celou hodinu'}
    >
      <Switch
        testid="setting-world-clock-hour-follows"
        label="Hodinová ručička se posouvá s minutovou"
        checked={settings.get('clock-hour-follows')}
        onchange={(v) => settings.set('clock-hour-follows', v)}
      />
    </SettingRow>
    <SettingRow label="Počet kol:">
      <Stepper
        testid="setting-world-clock-count"
        value={settings.get('clock-count')}
        min={settings.def('clock-count').min}
        max={settings.def('clock-count').max}
        onchange={(v) => settings.set('clock-count', v)}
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
