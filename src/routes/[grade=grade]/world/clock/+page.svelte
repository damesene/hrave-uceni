<script lang="ts">
  import type { PageProps } from './$types';
  import { KIND_NAMES } from '#lib/curriculum/games.js';
  import { gradeVariants } from '#lib/curriculum/index.js';
  import type { WorldSettings } from '#lib/curriculum/settings.js';
  import type { SettingValue } from '#lib/curriculum/types.js';
  import { routes } from '#lib/routes.js';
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

<div class="selector">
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

  <div class="type-grid">
    {#if variants.includes('digital')}
      <a
        class="type-card digital"
        data-testid="menu-digital"
        href={routes.world.clock(data.grade, 'digital')}
      >
        <div class="type-icon lcd" aria-hidden="true">13:30</div>
        <div class="type-name">{KIND_NAMES.digital}</div>
        <small>Hodiny s čísly, od rána do noci</small>
      </a>
    {/if}
    {#if variants.includes('analog')}
      <a
        class="type-card analog"
        data-testid="menu-analog"
        href={routes.world.clock(data.grade, 'analog')}
      >
        <div class="type-icon" aria-hidden="true">🕒</div>
        <div class="type-name">{KIND_NAMES.analog}</div>
        <small>Hodiny s ručičkami</small>
      </a>
    {/if}
  </div>
</div>

<style>
  .selector {
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .type-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }

  .type-card {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-decoration: none;
    border-radius: 18px;
    padding: 24px 12px;
    text-align: center;
    transition: all 0.2s;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.08);
    color: white;
  }

  .type-card:hover {
    transform: translateY(-3px);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.15);
  }
  .type-card:active {
    transform: scale(0.96);
  }

  .type-card.digital {
    background: linear-gradient(135deg, #6a96cc, #8fb3db);
  }
  .type-card.analog {
    background: linear-gradient(135deg, #d4726b, #e09a95);
  }

  .type-icon {
    font-size: 2.5rem;
    line-height: 1;
    height: 3rem;
    display: flex;
    align-items: center;
    margin-bottom: 8px;
  }

  .type-icon.lcd {
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.6rem;
    font-weight: 800;
    font-variant-numeric: tabular-nums;
    color: #4ade80;
    background: #1e293b;
    border-radius: 10px;
    padding: 4px 10px;
    height: auto;
    margin: 6px 0 14px;
  }

  .type-name {
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.2rem;
    font-weight: 700;
  }

  .type-card small {
    display: block;
    font-size: 0.8rem;
    opacity: 0.9;
    margin-top: 4px;
  }

  @media (max-width: 500px) {
    .type-card {
      padding: 18px 8px;
    }
  }
</style>
