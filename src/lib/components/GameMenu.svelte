<script lang="ts">
  import type { Category } from '#lib/data/words.js';
  import { goto } from '$app/navigation';
  import {
    appUrl,
    primaryLanguage,
    englishMaxGame,
    englishMaxPexeso,
    englishMaxChain,
    ENGLISH_GAME_LIMITS,
    ENGLISH_PEXESO_LIMITS,
    ENGLISH_CHAIN_LIMITS,
  } from '#lib/stores/game.js';
  import SettingsPanel from '#lib/components/SettingsPanel.svelte';
  import SettingRow from '#lib/components/SettingRow.svelte';
  import Stepper from '#lib/components/Stepper.svelte';

  interface Props {
    category: Category;
  }

  let { category }: Props = $props();

  const catBase = $derived(appUrl(category.id));
</script>

<SettingsPanel>
  <SettingRow label="Jazyk karet">
    <button
      class="lang-toggle-btn"
      data-testid="setting-en-language"
      onclick={() => primaryLanguage.update((l) => (l === 'cs' ? 'en' : 'cs'))}
    >
      {$primaryLanguage === 'cs' ? '🇨🇿 česky → 🇬🇧 anglicky' : '🇬🇧 anglicky → 🇨🇿 česky'}
    </button>
  </SettingRow>
  <SettingRow label="Kvíz, Pravda/Lež, Výslovnost" description="Max. počet slovíček ve hře">
    <Stepper
      testid="setting-en-max-game"
      value={$englishMaxGame}
      min={ENGLISH_GAME_LIMITS.min}
      max={ENGLISH_GAME_LIMITS.max}
      onchange={(v) => englishMaxGame.set(v)}
    />
  </SettingRow>
  <SettingRow label="Pexeso" description="Max. počet párů">
    <Stepper
      testid="setting-en-max-pexeso"
      value={$englishMaxPexeso}
      min={ENGLISH_PEXESO_LIMITS.min}
      max={ENGLISH_PEXESO_LIMITS.max}
      onchange={(v) => englishMaxPexeso.set(v)}
    />
  </SettingRow>
  <SettingRow label="Paměťový řetěz" description="Max. počet slovíček">
    <Stepper
      testid="setting-en-max-chain"
      value={$englishMaxChain}
      min={ENGLISH_CHAIN_LIMITS.min}
      max={ENGLISH_CHAIN_LIMITS.max}
      onchange={(v) => englishMaxChain.set(v)}
    />
  </SettingRow>
</SettingsPanel>

<div class="mode-select">
  <button class="learn-btn" data-testid="menu-learn" onclick={() => goto(`${catBase}/learn`)}>
    <div class="learn-icon">📖</div>
    <div class="learn-name">Učení</div>
    <small>Poslechni si slovíčka — česky i anglicky</small>
  </button>

  <div class="game-grid">
    <button
      class="game-card pexeso"
      data-testid="menu-pexeso"
      onclick={() => goto(`${catBase}/pexeso`)}
    >
      <div class="game-icon">🃏</div>
      <div class="game-name">Pexeso</div>
      <small>Najdi česko-anglické dvojice</small>
    </button>
    <button class="game-card quiz" data-testid="menu-quiz" onclick={() => goto(`${catBase}/quiz`)}>
      <div class="game-icon">🎯</div>
      <div class="game-name">Kvíz</div>
      <small>
        {$primaryLanguage === 'cs' ? 'Vyber správné anglické slovo' : 'Vyber správné české slovo'}
      </small>
    </button>
    <button
      class="game-card truefalse"
      data-testid="menu-truefalse"
      onclick={() => goto(`${catBase}/truefalse`)}
    >
      <div class="game-icon">✅❌</div>
      <div class="game-name">Pravda / Lež</div>
      <small>Sedí překlad k obrázku?</small>
    </button>
    <button
      class="game-card chain"
      data-testid="menu-chain"
      onclick={() => goto(`${catBase}/chain`)}
    >
      <div class="game-icon">🔗</div>
      <div class="game-name">Paměťový řetěz</div>
      <small>Zapamatuj si pořadí a seřaď</small>
    </button>
    <button
      class="game-card speech"
      data-testid="menu-speech"
      onclick={() => goto(`${catBase}/speech`)}
    >
      <div class="game-icon">🎤</div>
      <div class="game-name">Vyslovnost</div>
      <small>Řekni anglické slovíčko nahlas</small>
    </button>
  </div>
</div>

<style>
  .mode-select {
    display: flex;
    flex-direction: column;
    gap: 12px;
    width: 100%;
    margin-top: 16px;
  }

  /* Learn button — full width, card-like, no color */
  .learn-btn {
    background: var(--card);
    border: 3px solid var(--border);
    border-radius: 18px;
    padding: 20px 16px;
    text-align: center;
    cursor: pointer;
    transition: all 0.2s;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.05);
    font-family: inherit;
    width: 100%;
  }

  .learn-btn:hover {
    transform: translateY(-3px);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
    border-color: var(--blue);
  }

  .learn-btn:active {
    transform: scale(0.96);
  }

  .learn-icon {
    font-size: 2.5rem;
    margin-bottom: 4px;
  }
  .learn-name {
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.3rem;
    font-weight: 700;
    color: var(--text);
  }

  .learn-btn small {
    display: block;
    font-family: 'Nunito', sans-serif;
    font-size: 0.85rem;
    font-weight: 400;
    color: var(--text-light);
    margin-top: 2px;
  }

  /* Game grid — 2 columns like category grid */
  .game-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 12px;
    width: 100%;
  }

  .game-card {
    border: 3px solid transparent;
    border-radius: 18px;
    padding: 20px 12px;
    text-align: center;
    cursor: pointer;
    transition: all 0.2s;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.05);
    font-family: inherit;
    color: white;
  }

  .game-card:hover {
    transform: translateY(-3px);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
  }

  .game-card:active {
    transform: scale(0.96);
  }

  .game-card.pexeso {
    background: linear-gradient(135deg, #5ba8a0, #7cbfb8);
  }
  .game-card.quiz {
    background: linear-gradient(135deg, #d4726b, #e09a95);
  }
  .game-card.truefalse {
    background: linear-gradient(135deg, #8b7bbf, #a89ad4);
  }
  .game-card.chain {
    background: linear-gradient(135deg, #6a96cc, #8fb3db);
  }
  .game-card.speech {
    background: linear-gradient(135deg, #5ba88a, #7fbfa6);
  }

  .game-icon {
    font-size: 2.5rem;
    margin-bottom: 6px;
  }
  .game-name {
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.1rem;
    font-weight: 600;
  }

  .game-card small {
    display: block;
    font-family: 'Nunito', sans-serif;
    font-size: 0.75rem;
    font-weight: 400;
    opacity: 0.9;
    margin-top: 2px;
  }

  @media (max-width: 500px) {
    .learn-btn {
      padding: 16px 12px;
    }
    .learn-icon {
      font-size: 2rem;
    }
    .game-card {
      padding: 14px 8px;
    }
    .game-icon {
      font-size: 2rem;
    }
  }

  .lang-toggle-btn {
    padding: 5px 12px;
    border: 2px solid var(--border);
    border-radius: 50px;
    background: var(--card);
    font-family: 'Baloo 2', sans-serif;
    font-size: 0.85rem;
    font-weight: 600;
    color: var(--text);
    cursor: pointer;
    transition: all 0.2s;
    white-space: nowrap;
    flex-shrink: 0;
  }

  .lang-toggle-btn:hover {
    border-color: var(--blue);
  }
</style>
