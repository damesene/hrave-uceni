<script lang="ts">
  import type { GameResult } from '#lib/results.js';
  import { pickRound, trueFalseCards, type TrueFalseCard } from '#lib/games/english/rounds.js';
  import type { Word } from '#lib/content/types.js';
  import { speakWord, cancelSpeech } from '#lib/speech/tts.js';
  import { playEffect } from '#lib/audio/effects.js';
  import { delay } from '#lib/utils.js';
  import { destroySignal, runSteps, sequence } from '#lib/lifecycle.js';
  import { primaryLanguage } from '#lib/state/language.svelte.js';
  import { onMount, onDestroy } from 'svelte';
  import { timer } from '#lib/state/timer.svelte.js';
  import GameProgress from './GameProgress.svelte';
  import { judged, type RoundResult } from '#lib/progress.js';

  interface Props {
    /** Cards in a round (setting `max-game`). */
    maxWords: number;
    words: Word[];
    /** Called once when the game ends; the route page navigates to the results. */
    onfinish: (result: GameResult) => void;
  }

  let { words, onfinish, maxWords }: Props = $props();

  let queue = $state<TrueFalseCard[]>([]);
  let idx = $state(0);
  /** Each card's answer, for the progress pills. */
  let results = $state.raw<RoundResult[]>([]);
  /** Right first tries: read from the pills, so the score and the pills cannot differ. */
  const correct = $derived(results.filter((r) => r === 'right').length);
  let answered = $state(false);
  let locked = $state(false);
  let lastResult = $state<'good' | 'bad' | null>(null);
  /** The button the child pressed: it stays marked while the answer is shown. */
  let chosen = $state<boolean | null>(null);
  /**
   * A button's emoji: its label (✅ Pravda, ❌ Lež), or once pressed the result,
   * so a wrong "Pravda" shows ❌ on its red, a right "Lež" ✅ on its green.
   */
  const glyph = (value: boolean) =>
    chosen === value && lastResult ? (lastResult === 'good' ? '✅' : '❌') : value ? '✅' : '❌';

  const current = $derived<TrueFalseCard | null>(idx < queue.length ? queue[idx] : null);

  const primaryLang = $derived(primaryLanguage.value);

  let speaking = $state(false);

  const destroyed = destroySignal();
  /** Reading a card: a newer reading (or an answer) stops the older. */
  const reading = sequence(destroyed);

  onMount(() => timer.start());
  onDestroy(() => {
    cancelSpeech();
    timer.hide();
  });

  function buildQueue(wordList: Word[]): TrueFalseCard[] {
    const round = pickRound(wordList, maxWords);
    return trueFalseCards(round, wordList, primaryLang);
  }

  // Starts once per mount; the route remounts the game with {#key} (plan 4.4).
  // svelte-ignore state_referenced_locally
  queue = buildQueue(words);

  async function speakCard(card: TrueFalseCard) {
    const signal = reading.start();
    speaking = true;
    const tLang = primaryLang === 'cs' ? ('en' as const) : ('cs' as const);
    // The word, then the shown translation in the target language; stops when interrupted.
    if ((await speakWord(card.word, primaryLang, signal)) !== 'cancelled') {
      if ((await delay(200, signal)) === 'done')
        await speakWord(card.decoy ?? card.word, tLang, signal);
    }
    if (!signal.aborted) speaking = false;
  }

  onMount(() => {
    if (queue.length > 0) {
      speakCard(queue[0]);
    }
  });

  function questionWord(card: TrueFalseCard): string {
    return primaryLang === 'cs' ? card.word.cz : card.word.en;
  }

  /** The answer always runs to the next card; only leaving the game (destroyed) stops it. */
  async function answer(userSaidTrue: boolean) {
    if (locked || !current) return;
    const card = current;
    answered = true;
    chosen = userSaidTrue;
    locked = true;
    reading.stop();
    speaking = false;

    const isRight = userSaidTrue === card.isCorrect;
    if (isRight) {
      results = judged(results, idx, 'right');
      lastResult = 'good';
    } else {
      results = judged(results, idx, 'wrong');
      lastResult = 'bad';
    }
    const finished = await runSteps(destroyed, [
      () => delay(200, destroyed),
      () => playEffect(isRight ? 'correct' : 'wrong', destroyed),
      // The correct translation
      () => delay(300, destroyed),
      () => speakWord(card.word, primaryLang === 'cs' ? 'en' : 'cs', destroyed),
      () => delay(600, destroyed),
    ]);
    if (finished) advanceToNext();
  }

  function advanceToNext() {
    const nextIdx = idx + 1;
    idx = nextIdx;
    answered = false;
    chosen = null;
    locked = false;
    lastResult = null;

    if (nextIdx >= queue.length) {
      timer.stop();
      onfinish({ correct, total: queue.length, mode: 'score' });
    } else {
      speakCard(queue[nextIdx]);
    }
  }
</script>

<GameProgress {results} count={queue.length} current={idx} label="Kartička" scored attached />

{#if current}
  <button
    class="card joined"
    data-testid="truefalse-card"
    data-correct={current.isCorrect}
    class:good={lastResult === 'good'}
    class:bad={lastResult === 'bad'}
    class:is-right={lastResult === 'good'}
    class:is-wrong={lastResult === 'bad'}
    class:speaking
    onclick={() => !locked && !speaking && speakCard(current)}
  >
    <div class="card-question">{questionWord(current)}</div>
    <div class="card-answer">{current.shownText}</div>
    <div class="card-hint">
      {primaryLang === 'cs' ? 'Je to správný překlad?' : 'Is this the correct translation?'}
    </div>
  </button>

  <div class="buttons">
    <button
      class="tf-btn true"
      class:chosen={chosen === true}
      class:right={chosen === true && lastResult === 'good'}
      class:wrong={chosen === true && lastResult === 'bad'}
      class:is-right={chosen === true && lastResult === 'good'}
      class:is-wrong={chosen === true && lastResult === 'bad'}
      data-testid="truefalse-true"
      aria-pressed={chosen === true}
      onclick={() => answer(true)}
      disabled={answered}
    >
      <span class="glyph" aria-hidden="true">{glyph(true)}</span> Pravda
    </button>
    <button
      class="tf-btn false"
      class:chosen={chosen === false}
      class:right={chosen === false && lastResult === 'good'}
      class:wrong={chosen === false && lastResult === 'bad'}
      class:is-right={chosen === false && lastResult === 'good'}
      class:is-wrong={chosen === false && lastResult === 'bad'}
      data-testid="truefalse-false"
      aria-pressed={chosen === false}
      onclick={() => answer(false)}
      disabled={answered}
    >
      <span class="glyph" aria-hidden="true">{glyph(false)}</span> Lež
    </button>
  </div>

  {#if lastResult}
    <div
      class="feedback"
      data-testid="truefalse-feedback"
      class:good={lastResult === 'good'}
      class:bad={lastResult === 'bad'}
    >
      {lastResult === 'good'
        ? '🎉 Správně!'
        : `😕 Špatně! Správně: ${primaryLang === 'cs' ? current.word.en : current.word.cz}`}
    </div>
  {/if}
{/if}

<style>
  /* Under the progress strip (GameProgress attached): one card, the strip its top. */
  .card.joined {
    border-top: 0;
    border-radius: 0 0 var(--radius) var(--radius);
  }

  .card {
    background: var(--glass-fill);
    backdrop-filter: var(--glass-blur);
    border: 3px solid var(--glass-border);
    border-radius: var(--radius);
    padding: 30px;
    box-shadow: var(--glass-shadow);
    text-align: center;
    width: 100%;
    margin-bottom: 20px;
    transition:
      border-color 0.2s,
      background 0.2s,
      box-shadow 0.2s;
    cursor: pointer;
    font-family: inherit;
  }

  /* Hover only where there is a pointer that hovers: a tap leaves :hover on a
     touch screen, and the card would keep a blue frame after its reading. */
  @media (hover: hover) {
    .card:hover {
      border-color: var(--hover-border);
    }
  }

  .card-question {
    font-family: var(--font-display);
    font-size: 1.8rem;
    font-weight: 700;
    color: var(--word-primary);
    text-transform: uppercase;
    letter-spacing: 1px;
    margin-bottom: 4px;
  }
  .card-answer {
    font-family: var(--font-display);
    font-size: 1.3rem;
    font-weight: 600;
    color: var(--text);
    letter-spacing: 1px;
    margin-bottom: 8px;
  }
  .card-hint {
    font-family: var(--font-body);
    font-size: 0.9rem;
    color: var(--text-light);
  }

  .buttons {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 16px;
    width: 100%;
    max-width: 400px;
    margin: 0 auto 16px;
  }

  .tf-btn {
    padding: 20px;
    border: 3px solid var(--border);
    border-radius: var(--radius-md);
    background: var(--card);
    font-family: var(--font-display);
    font-size: 1.3rem;
    font-weight: 700;
    cursor: pointer;
    transition: all 0.2s;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.05);
  }

  .tf-btn:active:not(:disabled) {
    transform: scale(0.96);
  }
  .tf-btn.true {
    color: var(--success);
  }
  .tf-btn.false {
    color: var(--danger);
  }
  /*
   * Hover only on hover devices: a tap leaves :hover on the pressed button of a
   * touch screen, and on the next card it looked still chosen (green or red).
   */
  @media (hover: hover) {
    .tf-btn:hover:not(:disabled) {
      transform: translateY(-3px);
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
    }
    .tf-btn.true:hover:not(:disabled) {
      border-color: var(--success-frame);
      background: var(--correct-bg);
    }
    .tf-btn.false:hover:not(:disabled) {
      border-color: var(--danger-frame);
      background: var(--wrong-bg);
    }
  }

  /*
   * Answered (after the colour rules, so they win): the other button calm in the
   * disabled colours, its emoji grey, opaque; the chosen one marked.
   */
  .tf-btn:disabled {
    cursor: default;
    color: var(--disabled-text);
    background: var(--disabled-bg);
    border-color: var(--border);
    box-shadow: none;
  }
  /* The other button: its emoji faded with it, not a grey slab. */
  .tf-btn:disabled:not(.chosen) .glyph {
    opacity: 0.45;
  }
  /*
   * The pressed button is coloured by the result, not by its label: a wrong
   * "Pravda" turns red, a right "Lež" green, like the card and the feedback.
   */
  .tf-btn.chosen.right {
    color: var(--success);
  }
  .tf-btn.chosen.wrong {
    color: var(--danger);
  }

  .feedback {
    font-family: var(--font-display);
    font-size: 1.3rem;
    font-weight: 700;
    text-align: center;
    animation: fadeIn 0.3s;
  }
  .feedback.good {
    color: var(--success);
  }
  .feedback.bad {
    color: var(--danger);
  }

  @media (max-width: 500px) {
    .card-question {
      font-size: 1.4rem;
    }
    .card-answer {
      font-size: 1.1rem;
    }
    .tf-btn {
      padding: 16px;
      font-size: 1.1rem;
    }
  }
</style>
