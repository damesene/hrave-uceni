<script lang="ts">
  import type { Word } from '#lib/data/words.js';
  import { speakWord, speak, cancelSpeech } from '#lib/speech/tts.js';
  import { sounds } from '#lib/data/sounds.js';
  import { shuffle, delay } from '#lib/utils.js';
  import { goto } from '$app/navigation';
  import { appUrl, englishMaxPexeso } from '#lib/stores/game.js';
  import { onMount, onDestroy } from 'svelte';
  import { get } from 'svelte/store';
  import { startTimer, stopTimer, hideTimer, timerSeconds } from '#lib/stores/timer.js';
  import ScoreIcon from './ScoreIcon.svelte';
  import ScoreBar from './ScoreBar.svelte';

  interface Props {
    words: Word[];
    categoryId: string;
  }

  let { words, categoryId }: Props = $props();

  interface PexCard {
    id: number;
    type: 'cz' | 'en';
    word: string;
    en: string;
    cz: string;
    emoji: string;
    flipped: boolean;
    matched: boolean;
    wrong: boolean;
    matchedEmoji: string | null;
  }

  let cards = $state<PexCard[]>([]);
  let flipped = $state<number[]>([]);
  let matched = $state(0);
  let total = $state(0);
  let locked = $state(false);

  onMount(startTimer);
  onDestroy(() => {
    cancelSpeech();
    hideTimer();
  });

  function initGame() {
    const pick = shuffle(words).slice(0, $englishMaxPexeso);
    total = pick.length;
    matched = 0;
    flipped = [];
    locked = false;

    let id = 0;
    const raw: PexCard[] = [];
    for (const w of pick) {
      const shared = {
        en: w.en,
        cz: w.cz,
        emoji: w.emoji,
        flipped: false,
        matched: false,
        wrong: false,
        matchedEmoji: null,
      };
      raw.push({ ...shared, id: id++, type: 'cz', word: w.cz });
      raw.push({ ...shared, id: id++, type: 'en', word: w.en });
    }
    cards = shuffle(raw);
  }

  // Re-initialise when the words change (replaced by synchronous init in plan step 1.6).
  /* eslint-disable @typescript-eslint/no-unused-expressions -- reads are dependency tracking */
  $effect(() => {
    words;
    initGame();
  });
  /* eslint-enable @typescript-eslint/no-unused-expressions */

  let speakingCardId = $state<number | null>(null);

  async function speakCard(c: PexCard) {
    speakingCardId = c.id;
    await speakWord({ en: c.en, cz: c.cz, emoji: c.emoji }, c.type === 'en' ? 'en' : 'cs');
    if (speakingCardId === c.id) speakingCardId = null;
  }

  function findCard(id: number): PexCard {
    return cards.find((c) => c.id === id)!;
  }

  async function handleClick(card: PexCard) {
    if (card.flipped || card.matched) {
      if (speakingCardId !== card.id) speakCard(card);
      return;
    }

    if (locked) return;

    card.flipped = true;
    flipped = [...flipped, card.id];
    speakCard(card);

    if (flipped.length < 2) return;

    locked = true;
    const first = findCard(flipped[0]);
    const second = findCard(flipped[1]);
    const isMatch = first.en === second.en && first.type !== second.type;

    if (isMatch) {
      await delay(600);
      first.matched = true;
      second.matched = true;
      first.matchedEmoji = first.emoji;
      second.matchedEmoji = first.emoji;
      matched++;
      await speak(sounds.correct);

      if (matched === total) {
        stopTimer();
        const secs = get(timerSeconds);
        await delay(400);
        goto(
          appUrl(categoryId, `results?correct=${total}&total=${total}&time=${secs}&mode=pexeso`),
        );
      }
    } else {
      await delay(1000);
      first.wrong = true;
      second.wrong = true;
      await delay(400);
      first.flipped = false;
      first.wrong = false;
      second.flipped = false;
      second.wrong = false;
    }

    flipped = [];
    locked = false;
  }
</script>

<ScoreIcon mode="pexeso" {total} />

<ScoreBar>
  <div class="score-item"><span class="emoji">🃏</span> Nalezeno: {matched}/{total}</div>
</ScoreBar>

<div class="pexeso-grid">
  {#each cards as card (card.id)}
    <button
      class="pexeso-card"
      data-testid="pexeso-card"
      data-pair={card.en}
      class:flipped={card.flipped}
      class:matched={card.matched}
      class:wrong={card.wrong}
      class:speaking={speakingCardId === card.id}
      onclick={() => handleClick(card)}
    >
      <div class="pexeso-card-inner">
        <div class="pexeso-card-front">🃏</div>
        <div class="pexeso-card-back" class:is-en={card.type === 'en'}>
          {#if card.matchedEmoji}
            <div class="pex-emoji">{card.matchedEmoji}</div>
          {/if}
          <div class="pex-flag">{card.type === 'en' ? '🇬🇧' : '🇨🇿'}</div>
          <div class="pex-word">{card.word}</div>
        </div>
      </div>
    </button>
  {/each}
</div>

<style>
  .pexeso-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 10px;
    width: 100%;
  }

  .pexeso-card {
    aspect-ratio: 3 / 4;
    perspective: 600px;
    cursor: pointer;
    user-select: none;
    background: none;
    border: none;
    padding: 0;
    font: inherit;
  }

  .pexeso-card-inner {
    position: relative;
    width: 100%;
    height: 100%;
    transition: transform 0.5s cubic-bezier(0.4, 0.2, 0.2, 1);
    transform-style: preserve-3d;
  }

  .pexeso-card.flipped .pexeso-card-inner,
  .pexeso-card.matched .pexeso-card-inner {
    transform: rotateY(180deg);
  }

  .pexeso-card-front,
  .pexeso-card-back {
    position: absolute;
    inset: 0;
    border-radius: 14px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    backface-visibility: hidden;
    -webkit-backface-visibility: hidden;
    font-family: 'Baloo 2', sans-serif;
    padding: 6px;
  }

  .pexeso-card-front {
    background: linear-gradient(145deg, var(--card-front-from), var(--card-front-to));
    color: white;
    font-size: 2rem;
    box-shadow: 0 4px 14px var(--speaking-shadow);
    border: 3px solid rgba(255, 255, 255, 0.25);
  }
  .pexeso-card-front::after {
    content: '?';
    font-size: 1.2rem;
    opacity: 0.6;
    margin-top: 2px;
  }

  .pexeso-card-back {
    background: var(--card);
    border: 3px solid var(--border);
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.06);
    transform: rotateY(180deg);
    gap: 2px;
  }
  .pexeso-card-back .pex-flag {
    font-size: 0.75rem;
    opacity: 0.6;
  }
  .pexeso-card-back .pex-word {
    font-size: 1.1rem;
    font-weight: 700;
    color: var(--text);
    text-align: center;
    line-height: 1.2;
    word-break: break-word;
  }
  .pexeso-card-back.is-en .pex-word {
    color: var(--primary);
    text-transform: uppercase;
  }

  .pexeso-card.speaking .pexeso-card-back {
    border-color: var(--purple);
    background: var(--speaking-bg);
    animation: speakPulse 0.5s ease-in-out infinite alternate;
  }

  .pexeso-card.matched .pexeso-card-back {
    border-color: var(--green);
    background: var(--correct-bg);
  }
  .pexeso-card.matched .pex-emoji {
    font-size: 2rem;
    animation: popCorrect 0.5s ease;
  }
  .pexeso-card.matched .pex-word {
    font-size: 0.85rem;
    opacity: 0.7;
  }
  .pexeso-card.wrong .pexeso-card-back {
    border-color: var(--primary);
    background: var(--wrong-bg);
  }

  @media (max-width: 500px) {
    .pexeso-grid {
      gap: 6px;
    }
    .pexeso-card-back .pex-word {
      font-size: 0.9rem;
    }
    .pexeso-card-front {
      font-size: 1.5rem;
    }
  }
</style>
