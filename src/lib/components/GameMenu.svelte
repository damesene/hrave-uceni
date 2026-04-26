<script lang="ts">
  import type { Category } from '$lib/data/words';
  import { goto } from '$app/navigation';
  import { appUrl, primaryLanguage } from '$lib/stores/game';
  import LanguageToggle from './LanguageToggle.svelte';

  interface Props {
    category: Category;
  }

  let { category }: Props = $props();

  const catBase = $derived(appUrl(category.id));
</script>

<LanguageToggle />

<div class="sound-notice">
  🔊 <strong>Zapni si zvuk!</strong> uslyšíš slova anglicky i česky.
</div>

<div class="mode-select">
  <button class="learn-btn" onclick={() => goto(`${catBase}/learn`)}>
    <div class="learn-icon">📖</div>
    <div class="learn-name">Učení</div>
    <small>Poslechni si slovíčka — česky i anglicky</small>
  </button>

  <div class="game-grid">
    <button class="game-card pexeso" onclick={() => goto(`${catBase}/pexeso`)}>
      <div class="game-icon">🃏</div>
      <div class="game-name">Pexeso</div>
      <small>Najdi česko-anglické dvojice</small>
    </button>
    <button class="game-card quiz" onclick={() => goto(`${catBase}/quiz`)}>
      <div class="game-icon">🎯</div>
      <div class="game-name">Kvíz</div>
      <small>{$primaryLanguage === 'cs' ? 'Vyber správné anglické slovo' : 'Vyber správné české slovo'}</small>
    </button>
    <button class="game-card truefalse" onclick={() => goto(`${catBase}/truefalse`)}>
      <div class="game-icon">✅❌</div>
      <div class="game-name">Pravda / Lež</div>
      <small>Sedí překlad k obrázku?</small>
    </button>
    <button class="game-card chain" onclick={() => goto(`${catBase}/chain`)}>
      <div class="game-icon">🔗</div>
      <div class="game-name">Paměťový řetěz</div>
      <small>Zapamatuj si pořadí a seřaď</small>
    </button>
    <button class="game-card speech" onclick={() => goto(`${catBase}/speech`)}>
      <div class="game-icon">🎤</div>
      <div class="game-name">Vyslovnost</div>
      <small>Řekni anglické slovíčko nahlas</small>
    </button>
  </div>
</div>

<style>
  .sound-notice {
    background: var(--notice-bg);
    border: 2px solid var(--blue);
    border-radius: 16px;
    padding: 10px 16px;
    text-align: center;
    margin-bottom: 4px;
    font-family: 'Nunito', sans-serif;
    font-size: 0.9rem;
    color: var(--text);
    box-shadow: 0 4px 12px var(--notice-shadow);
    width: 100%;
  }

  .sound-notice strong { color: var(--blue); }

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

  .learn-btn:active { transform: scale(0.96); }

  .learn-icon { font-size: 2.5rem; margin-bottom: 4px; }
  .learn-name { font-family: 'Baloo 2', sans-serif; font-size: 1.3rem; font-weight: 700; color: var(--text); }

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

  .game-card:active { transform: scale(0.96); }

  .game-card.pexeso   { background: linear-gradient(135deg, #5BA8A0, #7CBFB8); }
  .game-card.quiz     { background: linear-gradient(135deg, #D4726B, #E09A95); }
  .game-card.truefalse { background: linear-gradient(135deg, #8B7BBF, #A89AD4); }
  .game-card.chain    { background: linear-gradient(135deg, #6A96CC, #8FB3DB); }
  .game-card.speech   { background: linear-gradient(135deg, #5BA88A, #7FBFA6); }

  .game-icon { font-size: 2.5rem; margin-bottom: 6px; }
  .game-name { font-family: 'Baloo 2', sans-serif; font-size: 1.1rem; font-weight: 600; }

  .game-card small {
    display: block;
    font-family: 'Nunito', sans-serif;
    font-size: 0.75rem;
    font-weight: 400;
    opacity: 0.9;
    margin-top: 2px;
  }

  @media (max-width: 500px) {
    .learn-btn { padding: 16px 12px; }
    .learn-icon { font-size: 2rem; }
    .game-card { padding: 14px 8px; }
    .game-icon { font-size: 2rem; }
  }
</style>
