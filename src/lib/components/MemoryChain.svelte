<script lang="ts">
  import type { GameResult } from '#lib/results.js';
  import { pickRound } from '#lib/games/english/rounds.js';
  import type { Word } from '#lib/content/types.js';
  import { speakWord, cancelSpeech } from '#lib/speech/tts.js';
  import { playEffect } from '#lib/audio/effects.js';
  import { destroySignal } from '#lib/lifecycle.js';
  import { reader } from '#lib/speech/reader.svelte.js';
  import { shuffle } from '#lib/utils.js';
  import { primaryLanguage } from '#lib/state/language.svelte.js';
  import { onMount, onDestroy } from 'svelte';
  import { timer } from '#lib/state/timer.svelte.js';
  import { englishDirection, englishItem } from '#lib/progress/items.js';
  import { gameRecorder } from '#lib/state/recorder.js';
  import ScoreIcon from './ScoreIcon.svelte';
  import { fly, scale } from 'svelte/transition';
  import { backOut } from 'svelte/easing';
  import { motion } from '#lib/motion.js';

  // The cards come in with Svelte transitions (Web Animations), never a CSS
  // animation on the card: .speaking sets `animation` for its pulse, and the
  // card's own animation would restart when the reading ends.

  interface Props {
    /** Cards in the chain (setting `max-chain`). */
    cards: number;
    words: Word[];
    /** Called once when the game ends; the route page navigates to the results. */
    onfinish: (result: GameResult) => void;
    /** The word set played (a unit's id, `custom`): recorded as the game's variant, for its stars. */
    wordSet?: string;
  }

  let { words, onfinish, cards, wordSet }: Props = $props();

  const primaryLang = $derived(primaryLanguage.value);
  const targetLang = $derived(primaryLang === 'cs' ? ('en' as const) : ('cs' as const));

  type Phase = 'memorize' | 'sort' | 'done';

  let phase = $state<Phase>('memorize');
  // Starts once per mount; the route remounts the game with {#key} (plan 4.4).
  // svelte-ignore state_referenced_locally
  let original = $state<Word[]>(pickRound(words, cards));
  let sortCards = $state<Word[]>([]);
  let allCorrect = $state(false);

  // Drag state
  let dragIdx = $state<number | null>(null);
  let dragOverIdx = $state<number | null>(null);

  // Touch drag state
  let touchDragEl = $state<HTMLElement | null>(null);
  let touchStartIdx = $state<number | null>(null);

  function primaryText(w: Word): string {
    return primaryLang === 'cs' ? w.cz : w.en;
  }
  function targetText(w: Word): string {
    return targetLang === 'cs' ? w.cz : w.en;
  }

  const destroyed = destroySignal();
  /** Answers and the result, for a logged-in child (no-op otherwise). */
  // The word set of this mount: a new word set remounts the game.
  // svelte-ignore state_referenced_locally
  const record = gameRecorder('english:chain', wordSet);
  /** Reading a card (`m:`, `s:`, `r:`, `o:` and the word id): another card stops the older reading. */
  const cardReader = reader<string>(destroyed);

  function speakCardWord(w: Word, lang: 'en' | 'cs', key: string) {
    void cardReader.read(key, [(signal) => speakWord(w, lang, signal)]);
  }

  onMount(() => timer.start());
  onDestroy(() => {
    cancelSpeech();
    timer.hide();
  });

  function startSorting() {
    sortCards = shuffle([...original]);
    phase = 'sort';
  }

  let finalTime = $state(0);

  function result(): GameResult {
    const total = original.length;
    if (allCorrect) return { correct: total, total, time: finalTime, mode: 'chain' };
    const correct = sortCards.filter((w, i) => w.id === original[i].id).length;
    return { correct, total, mode: 'chain' };
  }

  function confirm() {
    timer.stop();
    allCorrect = sortCards.every((w, i) => w.id === original[i].id);
    finalTime = timer.seconds;
    phase = 'done';
    // Each card in its place or not: one answer per card.
    original.forEach((w, i) =>
      record.recordAnswer(
        englishItem(w.id, englishDirection(primaryLang)),
        sortCards[i].id === w.id,
        i,
      ),
    );
    record.recordGame(result());
    void playEffect(allCorrect ? 'correct' : 'wrong', destroyed);
  }

  function goToResults() {
    onfinish(result());
  }

  // --- Mouse drag and drop ---

  function onDragStart(idx: number, e: DragEvent) {
    dragIdx = idx;
    e.dataTransfer!.effectAllowed = 'move';
  }

  function onDragOver(idx: number, e: DragEvent) {
    e.preventDefault();
    dragOverIdx = idx;
  }

  function onDragLeave() {
    dragOverIdx = null;
  }

  function onDrop(idx: number, e: DragEvent) {
    e.preventDefault();
    if (dragIdx !== null && dragIdx !== idx) {
      const updated = [...sortCards];
      const [moved] = updated.splice(dragIdx, 1);
      updated.splice(idx, 0, moved);
      sortCards = updated;
    }
    dragIdx = null;
    dragOverIdx = null;
  }

  // --- Touch drag and drop ---

  function onTouchStart(idx: number, e: TouchEvent) {
    touchStartIdx = idx;
    const el = e.currentTarget as HTMLElement;
    touchDragEl = el;
    el.classList.add('dragging');
  }

  function onTouchMove(e: TouchEvent) {
    // No preventDefault: Svelte's touch listeners are passive (Chrome logs an error);
    // scrolling during the drag is blocked by `touch-action: none` on the cards.
    if (touchDragEl === null) return;

    const touch = e.touches[0];
    const elements = document.elementsFromPoint(touch.clientX, touch.clientY);
    const card = elements.find((el) => el.hasAttribute('data-sort-idx'));
    if (card) {
      const overIdx = Number(card.getAttribute('data-sort-idx'));
      dragOverIdx = overIdx;
    }
  }

  function onTouchEnd() {
    if (touchStartIdx !== null && dragOverIdx !== null && touchStartIdx !== dragOverIdx) {
      const updated = [...sortCards];
      const [moved] = updated.splice(touchStartIdx, 1);
      updated.splice(dragOverIdx, 0, moved);
      sortCards = updated;
    }
    if (touchDragEl) {
      touchDragEl.classList.remove('dragging');
      touchDragEl = null;
    }
    touchStartIdx = null;
    dragOverIdx = null;
  }
</script>

<ScoreIcon mode="chain" total={original.length} />

<!-- The two steps, the current one marked (a 1 / 2 bar said nothing to a child). -->
<ol class="steps" data-testid="chain-steps">
  <li
    class:current={phase === 'memorize'}
    class:done={phase !== 'memorize'}
    aria-current={phase === 'memorize' ? 'step' : undefined}
  >
    👀 Zapamatuj
  </li>
  <li class="arrow" aria-hidden="true">→</li>
  <li
    class:current={phase === 'sort'}
    class:done={phase === 'done'}
    aria-current={phase === 'sort' ? 'step' : undefined}
  >
    🔀 Seřaď
  </li>
</ol>

{#if phase === 'memorize'}
  <div class="instruction">Zapamatuj si pořadí:</div>

  <div
    class="card-row"
    style:--cols={Math.min(original.length, 3)}
    class:few={original.length <= 4}
  >
    {#each original as w, i (w.id)}
      <button
        class="chain-card memorize"
        in:fly|global={motion({ y: 30, duration: 400, delay: i * 100, easing: backOut })}
        data-testid="chain-memorize-card"
        data-word={w.id}
        class:speaking={cardReader.isReading(`m:${w.id}`)}
        onclick={() => speakCardWord(w, primaryLang, `m:${w.id}`)}
      >
        <div class="card-number">{i + 1}</div>
        {#if primaryLang === 'cs'}
          <div class="card-emoji">{w.emoji}</div>
        {:else}
          <div class="card-emoji">❓</div>
        {/if}
        <div class="card-text primary">{primaryText(w)}</div>
        <div class="card-hint">🔊</div>
      </button>
    {/each}
  </div>

  <button
    class="btn btn-primary btn-lg chain-action"
    data-testid="chain-start"
    onclick={startSorting}
  >
    ▶ Jdu na to!
  </button>
{:else if phase === 'sort'}
  <div class="instruction">Seřaď ve správném pořadí:</div>

  <div
    class="card-row"
    style:--cols={Math.min(original.length, 3)}
    class:few={original.length <= 4}
  >
    {#each sortCards as w, i (w.id)}
      <button
        class="chain-card sort"
        in:scale|global={motion({ start: 0.9, duration: 300, delay: i * 100 })}
        data-testid="chain-sort-card"
        data-word={w.id}
        class:drag-over={dragOverIdx === i}
        class:is-chosen={dragOverIdx === i}
        class:speaking={cardReader.isReading(`s:${w.id}`)}
        data-sort-idx={i}
        draggable="true"
        ondragstart={(e) => onDragStart(i, e)}
        ondragover={(e) => onDragOver(i, e)}
        ondragleave={onDragLeave}
        ondrop={(e) => onDrop(i, e)}
        ontouchstart={(e) => onTouchStart(i, e)}
        ontouchmove={(e) => onTouchMove(e)}
        ontouchend={onTouchEnd}
        onclick={() => speakCardWord(w, targetLang, `s:${w.id}`)}
      >
        <div class="card-number">{i + 1}</div>
        <div class="card-text">{targetText(w)}</div>
        <div class="card-hint">↔ přetáhni</div>
      </button>
    {/each}
  </div>

  <button class="btn btn-primary btn-lg chain-action" data-testid="chain-confirm" onclick={confirm}>
    ✅ Hotovo
  </button>
{:else if phase === 'done'}
  <div class="instruction">Tvoje pořadí:</div>

  <div
    class="card-row"
    style:--cols={Math.min(original.length, 3)}
    class:few={original.length <= 4}
  >
    {#each sortCards as w, i (w.id)}
      {@const isRight = w.id === original[i].id}
      <button
        class="chain-card result"
        class:is-right={isRight}
        class:is-wrong={!isRight}
        class:speaking={cardReader.isReading(`r:${w.id}`)}
        onclick={() => speakCardWord(w, targetLang, `r:${w.id}`)}
      >
        <div class="card-number">{i + 1}</div>
        <div class="card-emoji">{w.emoji}</div>
        <div class="card-text">{targetText(w)}</div>
      </button>
    {/each}
  </div>

  <div class="instruction">Správné pořadí:</div>

  <div
    class="card-row"
    style:--cols={Math.min(original.length, 3)}
    class:few={original.length <= 4}
  >
    {#each original as w, i (w.id)}
      <button
        class="chain-card original-reveal"
        in:fly|global={motion({ y: 30, duration: 400, delay: i * 100, easing: backOut })}
        class:speaking={cardReader.isReading(`o:${w.id}`)}
        onclick={() => speakCardWord(w, primaryLang, `o:${w.id}`)}
      >
        <div class="card-number">{i + 1}</div>
        <div class="card-emoji">{w.emoji}</div>
        <div class="card-primary">{primaryText(w)}</div>
        <div class="card-text">{targetText(w)}</div>
      </button>
    {/each}
  </div>

  <button
    class="btn btn-primary btn-lg chain-action"
    data-testid="chain-results"
    onclick={goToResults}
  >
    ▶ Výsledky
  </button>
{/if}

<style>
  .instruction {
    font-family: var(--font-display);
    font-size: 1.2rem;
    color: var(--text);
    text-align: center;
    margin-bottom: 20px;
  }

  .card-row {
    display: flex;
    /* Up to 6 cards: a narrow screen puts them on two lines instead of cutting them off. */
    flex-wrap: wrap;
    gap: 12px;
    justify-content: center;
    width: 100%;
    margin-bottom: 24px;
    /* Cards of a row as tall as the tallest, their hints on one line at the bottom. */
    align-items: stretch;
  }

  .chain-card {
    /* Read aloud, a card is lifted a little more (global .speaking). */
    --speaking-glow: 0 6px 20px var(--speaking-shadow-strong);
    --speaking-glow-strong: 0 8px 28px var(--speaking-shadow-strong);
    display: flex;
    flex-direction: column;
    align-items: center;
    flex: 1 1 64px;
    max-width: 160px;
    background: var(--card);
    border: 3px solid var(--border);
    border-radius: var(--radius-md);
    padding: 16px 10px;
    text-align: center;
    cursor: pointer;
    transition:
      border-color 0.2s,
      background 0.2s,
      box-shadow 0.2s,
      transform 0.2s;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.05);
    font-family: inherit;
    position: relative;
    touch-action: none;
  }

  /* Hover only where there is a pointer that hovers: a tap leaves :hover on a
     touch screen, and the card would keep a blue frame after its reading. */
  @media (hover: hover) {
    .chain-card:hover {
      border-color: var(--hover-border);
      transform: translateY(-2px);
    }
  }

  .chain-card:active {
    transform: scale(0.96);
  }

  .chain-card.sort {
    cursor: grab;
  }

  .chain-card.sort:active {
    cursor: grabbing;
  }

  /* The drop target: the shared .is-chosen, a little larger. */
  .chain-card.drag-over {
    transform: scale(1.05);
  }

  .chain-card.result {
    cursor: pointer;
  }

  .chain-card.original-reveal {
    cursor: pointer;
    border-color: var(--border);
    background: var(--card);
  }

  .card-primary {
    font-family: var(--font-body);
    font-size: 0.85rem;
    margin-bottom: 2px;
  }

  .chain-card :global(.dragging) {
    opacity: 0.5;
  }

  .card-number {
    position: absolute;
    top: -10px;
    left: 50%;
    transform: translateX(-50%);
    background: var(--subject-accent);
    color: var(--on-accent);
    font-family: var(--font-display);
    font-size: 0.85rem;
    font-weight: 700;
    width: 24px;
    height: 24px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .card-emoji {
    font-size: 2.2rem;
    margin-bottom: 4px;
  }

  .card-text {
    font-family: var(--font-display);
    font-size: 1.1rem;
    font-weight: 700;
    color: var(--text);
    word-break: break-word;
    line-height: 1.1;
  }

  /* The primary language in --word-primary (CLAUDE.md), the cards to sort in --text. */
  .card-text.primary,
  .card-primary {
    color: var(--word-primary);
  }

  .chain-card.sort .card-text {
    text-transform: uppercase;
  }

  .card-hint {
    font-size: 0.75rem;
    color: var(--text-light);
    margin-top: auto;
    padding-top: 4px;
  }

  .steps {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    margin: 0 0 12px;
    padding: 0;
    list-style: none;
    font-family: var(--font-display);
    font-size: var(--fs-md);
    font-weight: 700;
    color: var(--text-light);
  }
  .steps li:not(.arrow) {
    padding: 6px 14px;
    border-radius: var(--radius-pill);
    border: 2px solid var(--border);
    background: var(--card);
  }
  .steps li.current {
    color: var(--on-accent);
    background: var(--subject-accent);
    border-color: transparent;
  }
  .steps li.done {
    color: var(--success);
    border-color: var(--success-frame);
  }

  /* Desktop with up to 4 cards: large words. */
  @media (min-width: 768px) {
    .few .card-text {
      font-size: var(--fs-xl);
    }
  }

  /* The step's one action, centred under the cards. */
  .chain-action {
    display: flex;
    margin: 0 auto;
  }

  @media (max-width: 500px) {
    /* Up to 3 cards per line, in reading order (6 cards: 3 + 3). */
    .card-row {
      display: grid;
      grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
    }
    .card-emoji {
      font-size: 1.8rem;
    }
    .card-text {
      font-size: 0.95rem;
    }
    .chain-card {
      padding: 12px 6px;
    }
    /* The cards to sort have no picture: taller, with big words, easy to grab. */
    .chain-card.sort {
      min-height: 104px;
      padding: 18px 6px 10px;
    }
    .chain-card.sort .card-text {
      margin: auto 0;
      font-size: clamp(16px, 4.8vw, 20px);
      overflow-wrap: anywhere;
    }
  }
</style>
