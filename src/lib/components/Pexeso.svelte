<script lang="ts">
  import type { GameResult } from '#lib/results.js';
  import { pexesoBoard, type PexesoCard } from '#lib/games/english/rounds.js';
  import type { Word } from '#lib/content/types.js';
  import { speakWord, cancelSpeech } from '#lib/speech/tts.js';
  import { playEffect } from '#lib/audio/effects.js';
  import { delay } from '#lib/utils.js';
  import { destroySignal, sequence } from '#lib/lifecycle.js';
  import { onMount, onDestroy } from 'svelte';
  import { timer } from '#lib/state/timer.svelte.js';
  import ScoreIcon from './ScoreIcon.svelte';
  import ScoreBar from './ScoreBar.svelte';

  interface Props {
    /** Pairs on the board (setting `max-pexeso`). */
    pairs: number;
    words: Word[];
    /** Called once when the game ends; the route page navigates to the results. */
    onfinish: (result: GameResult) => void;
  }

  let { words, onfinish, pairs }: Props = $props();

  // Starts once per mount; the route remounts the game with {#key} (plan 4.4).
  // svelte-ignore state_referenced_locally
  let cards = $state<PexesoCard[]>(pexesoBoard(words, pairs));
  let flipped = $state<number[]>([]);
  let matched = $state(0);
  const total = cards.length / 2;
  let locked = $state(false);

  onMount(() => timer.start());
  onDestroy(() => {
    cancelSpeech();
    timer.hide();
  });

  let speakingCardId = $state<number | null>(null);

  const destroyed = destroySignal();
  /** Reading a card: another card stops the older reading. */
  const reading = sequence(destroyed);

  async function speakCard(c: PexesoCard) {
    const signal = reading.start();
    speakingCardId = c.id;
    await speakWord(c.word, c.type === 'en' ? 'en' : 'cs', signal);
    if (!signal.aborted) speakingCardId = null;
  }

  function findCard(id: number): PexesoCard {
    return cards.find((c) => c.id === id)!;
  }

  async function handleClick(card: PexesoCard) {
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
    const isMatch = first.word.id === second.word.id && first.type !== second.type;

    // The pair is evaluated to the end; only leaving the game (destroyed) stops it.
    // Written out instead of runSteps because state changes sit between the waits.
    if (isMatch) {
      if ((await delay(600, destroyed)) === 'cancelled') return;
      first.matched = true;
      second.matched = true;
      first.matchedEmoji = first.word.emoji;
      second.matchedEmoji = first.word.emoji;
      matched++;
      reading.stop();
      speakingCardId = null;
      // The board stays open while it plays: reading a card does not stop an effect.
      const effect = playEffect('correct', destroyed);

      if (matched === total) {
        timer.stop();
        const secs = timer.seconds;
        // The last pair's effect ends before the results' fanfare starts.
        await effect;
        if ((await delay(400, destroyed)) === 'cancelled') return;
        onfinish({ correct: total, total, time: secs, mode: 'pexeso' });
      }
    } else {
      if ((await delay(1000, destroyed)) === 'cancelled') return;
      first.wrong = true;
      second.wrong = true;
      if ((await delay(400, destroyed)) === 'cancelled') return;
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
      data-pair={card.word.id}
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
          <div class="pex-word">{card.text}</div>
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
