<script lang="ts">
  import type { Word } from '#lib/content/types.js';
  import { speakWord, cancelSpeech } from '#lib/speech/tts.js';
  import { delay } from '#lib/utils.js';
  import { destroySignal } from '#lib/lifecycle.js';
  import { reader } from '#lib/speech/reader.svelte.js';
  import { onDestroy, onMount } from 'svelte';
  import { timer } from '#lib/state/timer.svelte.js';
  import { primaryLanguage } from '#lib/state/language.svelte.js';
  import { englishDirection, englishItem } from '#lib/progress/items.js';
  import { gameRecorder } from '#lib/state/recorder.js';

  interface Props {
    words: Word[];
    /** The word set played (a unit's id, `custom`): recorded as the game's variant, for its stars. */
    wordSet?: string;
  }

  let { words, wordSet }: Props = $props();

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

  /** Cards heard (practised), for a logged-in child (no-op otherwise); Learn has no end. */
  // The word set of this mount: a new word set remounts the game.
  // svelte-ignore state_referenced_locally
  const record = gameRecorder('english:learn', wordSet);

  /** Reading a card (by its index): the primary word, then the target one. */
  const cardReader = reader<number>(destroySignal());

  function playCard(idx: number, w: Word) {
    if (cardReader.isReading(idx)) return;
    record.recordPractice(englishItem(w.id, englishDirection(primaryLang)));
    void cardReader.read(idx, [
      (signal) => speakWord(w, primaryLang, signal),
      (signal) => delay(500, signal),
      (signal) => speakWord(w, targetLang, signal),
    ]);
  }
</script>

<div class="learn-title">📖 Ťukni na kartičku a uslyšíš slovíčko</div>

<div class="learn-grid">
  {#each words as w, i (w.id)}
    <button
      class="learn-card glass"
      data-testid="learn-card"
      data-word={w.id}
      class:speaking={cardReader.isReading(i)}
      onclick={() => playCard(i, w)}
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
    --glass-border-width: 3px;
    border-radius: var(--radius-lg);
    padding: 10px 14px;
    display: flex;
    align-items: center;
    gap: 12px;
    text-align: left;
    cursor: pointer;
    transition: all 0.2s;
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
