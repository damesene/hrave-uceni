<script lang="ts">
  import type { PageProps } from './$types';
  import { goto } from '$app/navigation';
  import { gradeVariants } from '#lib/curriculum/index.js';
  import { routes } from '#lib/routes.js';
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

  <div class="mode-grid">
    {#if variants.includes('addition')}
      <button
        class="mode-btn addition"
        data-testid="menu-addition"
        onclick={() => goto(routes.math.learn(data.grade, 'addition'))}
      >
        <div class="mode-icon">➕</div>
        <div class="mode-name">Sčítání</div>
        <small>Spočítej tečky dohromady</small>
      </button>
    {/if}
    {#if variants.includes('subtraction')}
      <button
        class="mode-btn subtraction"
        data-testid="menu-subtraction"
        onclick={() => goto(routes.math.learn(data.grade, 'subtraction'))}
      >
        <div class="mode-icon">➖</div>
        <div class="mode-name">Odčítání</div>
        <small>Spočítej zbývající tečky</small>
      </button>
    {/if}
  </div>
</div>

<style>
  .menu {
    display: flex;
    flex-direction: column;
    gap: 12px;
    width: 100%;
  }

  /* Mode buttons — mirrors GameMenu style */
  .mode-btn {
    border: 3px solid transparent;
    border-radius: 18px;
    padding: 20px 16px;
    text-align: center;
    cursor: pointer;
    transition: all 0.2s;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.05);
    font-family: inherit;
    color: white;
    width: 100%;
  }

  .mode-btn:hover {
    transform: translateY(-3px);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
  }
  .mode-btn:active {
    transform: scale(0.96);
  }

  .mode-btn.addition {
    background: linear-gradient(135deg, #5ba88a, #7fbfa6);
  }
  .mode-btn.subtraction {
    background: linear-gradient(135deg, #d4726b, #e09a95);
  }

  .mode-icon {
    font-size: 2.5rem;
    margin-bottom: 4px;
  }
  .mode-name {
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.3rem;
    font-weight: 700;
  }

  .mode-btn small {
    display: block;
    font-family: 'Nunito', sans-serif;
    font-size: 0.85rem;
    font-weight: 400;
    opacity: 0.9;
    margin-top: 2px;
  }

  .mode-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 12px;
  }

  @media (max-width: 500px) {
    .mode-btn {
      padding: 16px 12px;
    }
    .mode-icon {
      font-size: 2rem;
    }
  }
</style>
