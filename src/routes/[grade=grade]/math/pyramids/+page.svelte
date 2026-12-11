<script lang="ts">
  import type { PageProps } from './$types';
  import { gradeVariants } from '#lib/curriculum/index.js';
  import { routes } from '#lib/routes.js';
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

<div class="selector">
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

  <div class="type-grid">
    {#if variants.includes('addition')}
      <a
        class="type-card addition"
        data-testid="menu-addition"
        href={routes.math.pyramid(data.grade, 'addition')}
      >
        <div class="type-icon">➕</div>
        <div class="type-name">Sčítací</div>
        <small>Doplň pyramidu odspoda nahoru</small>
      </a>
    {/if}
    {#if variants.includes('subtraction')}
      <a
        class="type-card subtraction"
        data-testid="menu-subtraction"
        href={routes.math.pyramid(data.grade, 'subtraction')}
      >
        <div class="type-icon">➖</div>
        <div class="type-name">Odečítací</div>
        <small>Doplň pyramidu shora dolů</small>
      </a>
    {/if}
    {#if variants.includes('mixed')}
      <a
        class="type-card mixed"
        data-testid="menu-mixed"
        href={routes.math.pyramid(data.grade, 'mixed')}
      >
        <div class="type-icon">➕➖</div>
        <div class="type-name">Smíšená</div>
        <small>Náhodně sčítání i odečítání</small>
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
    display: block;
    text-decoration: none;
    border: 3px solid transparent;
    border-radius: 18px;
    padding: 28px 12px;
    text-align: center;
    cursor: pointer;
    transition: all 0.2s;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.08);
    font-family: inherit;
    color: white;
  }

  .type-card:hover {
    transform: translateY(-3px);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.15);
  }
  .type-card:active {
    transform: scale(0.96);
  }

  .type-card.addition {
    background: linear-gradient(135deg, #5ba88a, #7fbfa6);
  }
  .type-card.subtraction {
    background: linear-gradient(135deg, #d4726b, #e09a95);
  }
  .type-card.mixed {
    background: linear-gradient(135deg, #8b7bbf, #a89ad4);
  }

  .type-icon {
    font-size: 2.5rem;
    margin-bottom: 8px;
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
      padding: 20px 8px;
    }
    .type-icon {
      font-size: 2rem;
    }
  }
</style>
