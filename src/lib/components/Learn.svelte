<script lang="ts">
  import type { Word } from '$lib/data/words';
  import { speakWord, cancelSpeech } from '$lib/speech/tts';
  import { delay } from '$lib/utils';
  import { onDestroy, onMount } from 'svelte';
  import { startTimer, hideTimer } from '$lib/stores/timer';
  import { primaryLanguage } from '$lib/stores/game';

  interface Props {
    words: Word[];
  }

  let { words }: Props = $props();
  let speakingIdx = $state<number | null>(null);

  const primaryLang = $derived($primaryLanguage);
  const targetLang = $derived(primaryLang === 'cs' ? 'en' as const : 'cs' as const);

  function primaryText(w: Word): string { return primaryLang === 'cs' ? w.cz : w.en; }
  function targetText(w: Word): string  { return targetLang === 'cs' ? w.cz : w.en; }

  onMount(startTimer);
  onDestroy(() => { cancelSpeech(); hideTimer(); });

  let playGeneration = 0;

  async function playCard(idx: number, w: Word) {
    const gen = ++playGeneration;
    speakingIdx = idx;
    await speakWord(w, primaryLang);
    if (gen !== playGeneration) return;
    await delay(500);
    if (gen !== playGeneration) return;
    await speakWord(w, targetLang);
    if (gen !== playGeneration) return;
    speakingIdx = null;
  }
</script>

<div class="learn-title">📖 Klikni na kartičku — uslyšíš slovíčko</div>

<div class="learn-grid">
  {#each words as w, i (w.en)}
    <button
      class="learn-card"
      class:speaking={speakingIdx === i}
      onclick={() => speakingIdx !== i && playCard(i, w)}
    >
      <div class="learn-card-emoji">{w.emoji}</div>
      <div class="learn-card-primary">{primaryText(w)}</div>
      <div class="learn-card-secondary">{targetText(w)}</div>
      <div class="learn-card-sound">🔊 klikni</div>
    </button>
  {/each}
</div>

<style>
  .learn-title {
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.1rem;
    color: var(--text-light);
    text-align: center;
    margin-bottom: 16px;
  }

  .learn-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
    width: 100%;
  }

  .learn-card {
    background: var(--card);
    border: 3px solid var(--border);
    border-radius: 18px;
    padding: 16px 10px;
    text-align: center;
    cursor: pointer;
    transition: all 0.2s;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.05);
    user-select: none;
    font-family: inherit;
  }

  .learn-card:hover {
    transform: translateY(-3px);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.1);
    border-color: var(--blue);
  }

  .learn-card:active { transform: scale(0.96); }

  .learn-card.speaking {
    border-color: var(--purple);
    background: #F5F3FF;
    animation: speakPulse 0.5s ease-in-out infinite alternate;
  }

  @keyframes speakPulse {
    from { box-shadow: 0 4px 14px rgba(167, 139, 250, 0.2); }
    to   { box-shadow: 0 8px 28px rgba(167, 139, 250, 0.4); }
  }

  .learn-card-emoji     { font-size: 2.8rem; line-height: 1.2; }
  .learn-card-primary   { font-family: 'Baloo 2', sans-serif; font-size: 1.3rem; font-weight: 700; color: var(--primary); text-transform: uppercase; letter-spacing: 1px; margin-top: 4px; }
  .learn-card-secondary { font-family: 'Baloo 2', sans-serif; font-size: 1rem; font-weight: 600; color: var(--text); margin-top: 2px; }
  .learn-card-sound     { font-size: 0.85rem; color: var(--text-light); opacity: 0.6; margin-top: 4px; }

  @media (max-width: 500px) {
    .learn-card-emoji     { font-size: 2.2rem; }
    .learn-card-secondary { font-size: 1.1rem; }
    .learn-grid       { gap: 8px; }
  }
</style>
