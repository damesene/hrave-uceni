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

<div class="mode-select">
  <button class="mode-btn learn" onclick={() => goto(`${catBase}/learn`)}>
    📖 Učení
    <small>Poslechni si slovíčka — česky i anglicky</small>
  </button>
  <button class="mode-btn pexeso" onclick={() => goto(`${catBase}/pexeso`)}>
    🃏 Pexeso
    <small>Najdi česko-anglické dvojice</small>
  </button>
  <button class="mode-btn quiz" onclick={() => goto(`${catBase}/quiz`)}>
    🎯 Kvíz
    <small>{$primaryLanguage === 'cs' ? 'Vyber správné anglické slovo' : 'Vyber správné české slovo'}</small>
  </button>
  <button class="mode-btn truefalse" onclick={() => goto(`${catBase}/truefalse`)}>
    ✅❌ Pravda / Lež
    <small>Sedí překlad k obrázku?</small>
  </button>
  <button class="mode-btn chain" onclick={() => goto(`${catBase}/chain`)}>
    🔗 Paměťový řetěz
    <small>Zapamatuj si pořadí a seřaď</small>
  </button>
  <button class="mode-btn speech" onclick={() => goto(`${catBase}/speech`)}>
    🎤 Vyslovnost
    <small>Řekni anglické slovíčko nahlas</small>
  </button>
</div>

<style>
  .mode-select {
    display: flex;
    flex-direction: column;
    gap: 16px;
    align-items: center;
    margin-top: 16px;
  }

  .mode-btn {
    width: 100%;
    max-width: 360px;
    padding: 24px;
    border: none;
    border-radius: var(--radius);
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.3rem;
    font-weight: 600;
    color: white;
    cursor: pointer;
    box-shadow: var(--shadow);
    transition: transform 0.2s, box-shadow 0.2s;
  }

  .mode-btn:hover  { transform: translateY(-3px) scale(1.02); box-shadow: 0 12px 40px rgba(0, 0, 0, 0.15); }
  .mode-btn:active { transform: scale(0.97); }

  .mode-btn.learn  { background: linear-gradient(135deg, var(--orange), #FDBA74); }
  .mode-btn.pexeso { background: linear-gradient(135deg, var(--secondary), #7EDDD6); }
  .mode-btn.quiz      { background: linear-gradient(135deg, var(--primary), #FF8E8E); }
  .mode-btn.truefalse { background: linear-gradient(135deg, var(--purple), #C4B5FD); }
  .mode-btn.chain     { background: linear-gradient(135deg, var(--blue), #93C5FD); }
  .mode-btn.speech    { background: linear-gradient(135deg, #10B981, #6EE7B7); }

  .mode-btn small {
    display: block;
    font-family: 'Nunito', sans-serif;
    font-size: 0.85rem;
    font-weight: 400;
    opacity: 0.9;
    margin-top: 4px;
  }
</style>
