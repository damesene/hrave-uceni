<script lang="ts">
  import type { Word } from '#lib/content/types.js';
  import { speakWord, cancelSpeech } from '#lib/speech/tts.js';
  import { delay } from '#lib/utils.js';
  import { destroySignal, sequence } from '#lib/lifecycle.js';
  import { onDestroy, onMount } from 'svelte';
  import { timer } from '#lib/state/timer.svelte.js';
  import { primaryLanguage } from '#lib/state/language.svelte.js';

  interface Props {
    words: Word[];
  }

  let { words }: Props = $props();
  let speakingIdx = $state<number | null>(null);

  const primaryLang = $derived(primaryLanguage.value);
  const targetLang = $derived(primaryLang === 'cs' ? ('en' as const) : ('cs' as const));

  function primaryText(w: Word): string {
    return primaryLang === 'cs' ? w.cz : w.en;
  }
  function targetText(w: Word): string {
    return targetLang === 'cs' ? w.cz : w.en;
  }

  onMount(() => timer.start());
  onDestroy(() => {
    cancelSpeech();
    timer.hide();
  });

  /** Reading a card: clicking another card stops the older reading. */
  const reading = sequence(destroySignal());

  async function playCard(idx: number, w: Word) {
    const signal = reading.start();
    speakingIdx = idx;
    if ((await speakWord(w, primaryLang, signal)) !== 'cancelled') {
      if ((await delay(500, signal)) === 'done') await speakWord(w, targetLang, signal);
    }
    if (!signal.aborted) speakingIdx = null;
  }
</script>

<div class="learn-title">📖 Klikni na kartičku a uslyšíš slovíčko</div>

<div class="learn-grid">
  {#each words as w, i (w.id)}
    <button
      class="learn-card"
      data-testid="learn-card"
      data-word={w.id}
      class:speaking={speakingIdx === i}
      onclick={() => speakingIdx !== i && playCard(i, w)}
    >
      <div class="learn-card-emoji">{w.emoji}</div>
      <div class="learn-card-body">
        <div class="learn-card-primary">{primaryText(w)}</div>
        <div class="learn-card-secondary">{targetText(w)}</div>
        <div class="learn-card-sound">🔊 klikni</div>
      </div>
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
    /* minmax(0, …): a long word or a two-keycap emoji never widens a column past the screen. */
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
    width: 100%;
  }

  .learn-card {
    background: var(--card);
    border: 3px solid var(--border);
    border-radius: 18px;
    padding: 10px 14px;
    display: flex;
    align-items: center;
    gap: 12px;
    text-align: left;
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

  .learn-card:active {
    transform: scale(0.96);
  }

  .learn-card.speaking {
    border-color: var(--purple);
    background: var(--speaking-bg);
    animation: speakPulse 0.5s ease-in-out infinite alternate;
  }

  .learn-card-emoji {
    font-size: 2.2rem;
    line-height: 1;
    flex-shrink: 0;
  }
  .learn-card-body {
    display: flex;
    flex-direction: column;
    gap: 1px;
    min-width: 0;
  }
  .learn-card-primary {
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.1rem;
    font-weight: 700;
    color: var(--primary);
    text-transform: uppercase;
    letter-spacing: 1px;
    overflow-wrap: anywhere;
  }
  .learn-card-secondary {
    font-family: 'Baloo 2', sans-serif;
    font-size: 0.95rem;
    font-weight: 600;
    color: var(--text);
  }
  .learn-card-sound {
    font-size: 0.75rem;
    color: var(--text-light);
    opacity: 0.6;
  }

  @media (max-width: 500px) {
    /* Emoji above the words: two keycaps (1️⃣9️⃣) and "DEVATENÁCT" do not fit side by side. */
    .learn-card {
      flex-direction: column;
      text-align: center;
      gap: 4px;
      padding: 10px 8px;
    }
    .learn-card-primary {
      letter-spacing: 0;
    }
    .learn-card-emoji {
      font-size: 1.9rem;
    }
    .learn-grid {
      gap: 8px;
    }
  }
</style>
