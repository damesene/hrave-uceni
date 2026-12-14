<script lang="ts">
  import type { GameResult } from '#lib/results.js';
  import { pexesoBoard, type PexesoCard } from '#lib/games/english/rounds.js';
  import { pexesoLayout } from '#lib/games/english/pexeso-layout.js';
  import type { Word } from '#lib/content/types.js';
  import { speakWord, cancelSpeech } from '#lib/speech/tts.js';
  import { playEffect } from '#lib/audio/effects.js';
  import { delay } from '#lib/utils.js';
  import { destroySignal } from '#lib/lifecycle.js';
  import { reader } from '#lib/speech/reader.svelte.js';
  import { onMount, onDestroy } from 'svelte';
  import { timer } from '#lib/state/timer.svelte.js';
  import { primaryLanguage } from '#lib/state/language.svelte.js';
  import { englishDirection, englishItem } from '#lib/progress/items.js';
  import { gameRecorder } from '#lib/state/recorder.js';
  import ScoreIcon from './ScoreIcon.svelte';

  interface Props {
    /** Pairs on the board (setting `max-pexeso`). */
    pairs: number;
    words: Word[];
    /** Called once when the game ends; the route page navigates to the results. */
    onfinish: (result: GameResult) => void;
    /** The word set played (a unit's id, `custom`): recorded as the game's variant, for its stars. */
    wordSet?: string;
  }

  let { words, onfinish, pairs, wordSet }: Props = $props();

  /** Cards in the primary language show their word in --word-primary (CLAUDE.md). */
  const primaryType = $derived(primaryLanguage.value === 'cs' ? 'cz' : 'en');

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

  const destroyed = destroySignal();
  /** Pairs found (practised) and the result, for a logged-in child (no-op otherwise). */
  // The word set of this mount: a new word set remounts the game.
  // svelte-ignore state_referenced_locally
  const record = gameRecorder('english:pexeso', wordSet);
  /** Reading a card (by its id): another card stops the older reading. */
  const cardReader = reader<number>(destroyed);

  function speakCard(c: PexesoCard, restart = false) {
    void cardReader.read(
      c.id,
      [(signal) => speakWord(c.word, c.type === 'en' ? 'en' : 'cs', signal)],
      {
        restart,
      },
    );
  }

  function findCard(id: number): PexesoCard {
    return cards.find((c) => c.id === id)!;
  }

  async function handleClick(card: PexesoCard) {
    if (card.flipped || card.matched) {
      speakCard(card);
      return;
    }

    if (locked) return;

    card.flipped = true;
    flipped = [...flipped, card.id];
    speakCard(card, true);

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
      record.recordPractice(englishItem(first.word.id, englishDirection(primaryLanguage.value)));
      cardReader.stop();
      // The board stays open while it plays: reading a card does not stop an effect.
      const effect = playEffect('correct', destroyed);

      if (matched === total) {
        timer.stop();
        const secs = timer.seconds;
        const result: GameResult = { correct: total, total, time: secs, mode: 'pexeso' };
        record.recordGame(result);
        // The last pair's effect ends before the results' fanfare starts.
        await effect;
        if ((await delay(400, destroyed)) === 'cancelled') return;
        onfinish(result);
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

  // The board fits the window: as many columns as make the cards largest (3 to 8).
  let innerWidth = $state(1024);
  let innerHeight = $state(768);
  const gap = $derived(innerWidth <= 500 ? 6 : 10);
  const layout = $derived(
    pexesoLayout(
      cards.length,
      Math.min(innerWidth, 700) - 40,
      Math.max(innerHeight - 150, 240),
      gap,
    ),
  );
</script>

<svelte:window bind:innerWidth bind:innerHeight />

<ScoreIcon mode="pexeso" {total} />

<div
  class="pexeso-grid"
  class:big={layout.cardWidth >= 130}
  style:--columns={layout.columns}
  style:--gap="{gap}px"
  style:max-width="{layout.columns * layout.cardWidth + (layout.columns - 1) * gap}px"
>
  {#each cards as card (card.id)}
    <button
      class="pexeso-card"
      data-testid="pexeso-card"
      data-pair={card.word.id}
      class:flipped={card.flipped}
      class:matched={card.matched}
      onclick={() => handleClick(card)}
    >
      <div class="pexeso-card-inner">
        <!-- The back of a card as drawn in the Pexeso icon: a frame and a star. -->
        <div class="pexeso-card-front">
          <svg class="card-motif" viewBox="0 0 40 52" aria-hidden="true" focusable="false">
            <rect class="frame" x="4" y="4" width="32" height="44" rx="5" />
            <path
              class="star"
              d="M20 17L22.29 22.84L28.56 23.22L23.71 27.21L25.29 33.28L20 29.9L14.71 33.28L16.29 27.21L11.44 23.22L17.71 22.84Z"
            />
          </svg>
        </div>
        <div
          class="pexeso-card-back"
          class:is-en={card.type === 'en'}
          class:is-primary={card.type === primaryType}
          class:is-right={card.matched}
          class:is-wrong={card.wrong}
          class:speaking={cardReader.isReading(card.id)}
        >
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
  /* Columns and width come from pexesoLayout (every row fits the window). */
  .pexeso-grid {
    display: grid;
    grid-template-columns: repeat(var(--columns, 4), 1fr);
    gap: var(--gap, 10px);
    width: 100%;
    margin: 0 auto;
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
    border-radius: var(--radius-md);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    backface-visibility: hidden;
    -webkit-backface-visibility: hidden;
    font-family: var(--font-display);
    padding: 6px;
  }

  .pexeso-card-front {
    background: linear-gradient(145deg, var(--card-front-from), var(--card-front-to));
    color: white;
    font-size: 2rem;
    box-shadow: 0 4px 14px rgba(15, 23, 42, 0.12);
    border: 3px solid rgba(255, 255, 255, 0.25);
  }
  .card-motif {
    width: 100%;
    height: 100%;
  }
  .card-motif .frame {
    fill: none;
    stroke: rgba(255, 255, 255, 0.55);
    stroke-width: 1.6;
  }
  .card-motif .star {
    fill: white;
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
    text-transform: uppercase;
  }
  .pexeso-card-back.is-primary .pex-word {
    color: var(--word-primary);
  }

  .pexeso-card.matched .pex-emoji {
    font-size: 2rem;
    animation: popCorrect 0.5s ease;
  }
  /* Large cards (desktop): large words. */
  .pexeso-grid.big .pex-word {
    font-size: var(--fs-xl);
  }
  .pexeso-card.matched .pex-word {
    font-size: 0.85rem;
    opacity: 0.7;
  }

  @media (max-width: 500px) {
    /* With the screen (a 360px phone: 17px), a long word on two lines. */
    .pexeso-card-back .pex-word {
      font-size: clamp(16px, 4.8vw, 22px);
      overflow-wrap: anywhere;
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
      line-clamp: 2;
      overflow: hidden;
    }
    .pexeso-card-front {
      font-size: 1.5rem;
    }
  }
</style>
