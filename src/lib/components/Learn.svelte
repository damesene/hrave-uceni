<script lang="ts">
  import type { Word } from '#lib/content/types.js';
  import { speakWord, cancelSpeech } from '#lib/speech/tts.js';
  import { delay } from '#lib/utils.js';
  import { destroySignal, sequence } from '#lib/lifecycle.js';
  import { onDestroy, onMount } from 'svelte';
  import { timer } from '#lib/state/timer.svelte.js';
  import { primaryLanguage } from '#lib/state/language.svelte.js';
  import { SvelteSet } from 'svelte/reactivity';
  import GameProgress from './GameProgress.svelte';

  interface Props {
    words: Word[];
  }

  let { words }: Props = $props();
  let speakingIdx = $state<number | null>(null);
  /** Words the child has listened to: the progress bar fills as each is heard once. */
  const heard = new SvelteSet<string>();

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
    heard.add(w.id);
    if ((await speakWord(w, primaryLang, signal)) !== 'cancelled') {
      if ((await delay(500, signal)) === 'done') await speakWord(w, targetLang, signal);
    }
    if (!signal.aborted) speakingIdx = null;
  }
</script>

<!-- A pill per card, filled once it is heard (in any order, so no current one). -->
<GameProgress
  results={words.map((w) => (heard.has(w.id) ? 'done' : undefined))}
  count={words.length}
  current={-1}
  label="Poslechnuto"
/>

<div class="learn-title">📖 Ťukni na kartičku a uslyšíš slovíčko</div>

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
        <div class="learn-card-sound">🔊 Ťukni</div>
      </div>
    </button>
  {/each}
</div>

<style>
  .learn-title {
    font-family: var(--font-display);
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
    background: var(--glass-fill);
    backdrop-filter: var(--glass-blur);
    border: 3px solid var(--glass-border);
    border-radius: var(--radius-lg);
    padding: 10px 14px;
    display: flex;
    align-items: center;
    gap: 12px;
    text-align: left;
    cursor: pointer;
    transition: all 0.2s;
    box-shadow: var(--glass-shadow);
    user-select: none;
    font-family: inherit;
  }

  /* Hover only where there is a pointer that hovers: a tap leaves :hover on a
     touch screen, and the card would keep a blue frame after its reading. */
  @media (hover: hover) {
    .learn-card:hover {
      transform: translateY(-3px);
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.1);
      border-color: var(--hover-border);
    }
  }

  .learn-card:active {
    transform: scale(0.96);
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
    font-family: var(--font-display);
    font-size: 1.1rem;
    font-weight: 700;
    color: var(--word-primary);
    text-transform: uppercase;
    letter-spacing: 1px;
    overflow-wrap: anywhere;
  }
  .learn-card-secondary {
    font-family: var(--font-display);
    font-size: 0.95rem;
    font-weight: 600;
    color: var(--text);
  }
  .learn-card-sound {
    font-size: 0.75rem;
    color: var(--text-light);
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
