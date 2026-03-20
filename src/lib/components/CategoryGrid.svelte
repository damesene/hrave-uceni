<script lang="ts">
  import type { Category } from '$lib/data/words';
  import { getVoiceInfo } from '$lib/speech/tts';
  import { goto } from '$app/navigation';
  import { appUrl } from '$lib/stores/game';

  interface Props {
    categories: Category[];
  }

  let { categories }: Props = $props();
  let voiceInfo = $state(getVoiceInfo());

  $effect(() => {
    const interval = setInterval(() => {
      const info = getVoiceInfo();
      if (info) { voiceInfo = info; clearInterval(interval); }
    }, 500);
    return () => clearInterval(interval);
  });
</script>

<div class="sound-notice">
  🔊 <strong>Hra mluví!</strong> Zapni si zvuk — uslyšíš slova anglicky i česky.
  {#if voiceInfo}
    <br><span class="voice-info">EN: {voiceInfo.en} · CZ: {voiceInfo.cz}</span>
  {/if}
</div>

<div class="cat-title">Vyber si kategorii:</div>

<div class="cat-grid">
  {#each categories as cat (cat.id)}
    <button class="cat-card" onclick={() => goto(appUrl(cat.id))}>
      <div class="cat-card-icon">{cat.icon}</div>
      <div class="cat-card-name">{cat.name}</div>
    </button>
  {/each}
</div>

<style>
  .sound-notice {
    background: linear-gradient(135deg, #EFF6FF, #F0F9FF);
    border: 2px solid var(--blue);
    border-radius: 16px;
    padding: 16px 20px;
    text-align: center;
    margin-bottom: 20px;
    font-family: 'Nunito', sans-serif;
    font-size: 0.95rem;
    color: var(--text);
    box-shadow: 0 4px 12px rgba(96, 165, 250, 0.15);
    width: 100%;
  }

  .sound-notice strong { color: var(--blue); }
  .voice-info { font-size: 0.8rem; opacity: 0.7; }

  .cat-title {
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.2rem;
    color: var(--text);
    text-align: center;
    margin-bottom: 16px;
  }

  .cat-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 12px;
    width: 100%;
  }

  .cat-card {
    background: var(--card);
    border: 3px solid var(--border);
    border-radius: 18px;
    padding: 20px 12px;
    text-align: center;
    cursor: pointer;
    transition: all 0.2s;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.05);
    font-family: inherit;
  }

  .cat-card:hover {
    transform: translateY(-3px);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
    border-color: var(--blue);
  }

  .cat-card:active { transform: scale(0.96); }
  .cat-card-icon { font-size: 2.5rem; margin-bottom: 6px; }
  .cat-card-name { font-family: 'Baloo 2', sans-serif; font-size: 1.1rem; font-weight: 600; color: var(--text); }

  @media (max-width: 500px) {
    .cat-card { padding: 14px 8px; }
    .cat-card-icon { font-size: 2rem; }
  }
</style>
