<script lang="ts">
  import type { Word } from '#lib/data/words.js';
  import { speakWord, speak, cancelSpeech } from '#lib/speech/tts.js';
  import { sounds } from '#lib/data/sounds.js';
  import { shuffle, delay } from '#lib/utils.js';
  import { goto } from '$app/navigation';
  import { appUrl, primaryLanguage, englishMaxGame } from '#lib/stores/game.js';
  import { onMount, onDestroy } from 'svelte';
  import { startTimer, stopTimer, hideTimer } from '#lib/stores/timer.js';
  import ScoreBar from './ScoreBar.svelte';
  import ProgressBar from './ProgressBar.svelte';

  interface Props {
    words: Word[];
    categoryId: string;
  }

  let { words, categoryId }: Props = $props();

  interface Card {
    word: Word;
    shownText: string;
    isCorrect: boolean;
  }

  let queue = $state<Card[]>([]);
  let idx = $state(0);
  let correct = $state(0);
  let wrong = $state(0);
  let answered = $state(false);
  let locked = $state(false);
  let lastResult = $state<'good' | 'bad' | null>(null);

  const current = $derived<Card | null>(idx < queue.length ? queue[idx] : null);
  const progress = $derived(queue.length > 0 ? idx / queue.length : 0);

  const primaryLang = $derived($primaryLanguage);

  let speaking = $state(false);
  let speakGen = 0;

  onMount(startTimer);
  onDestroy(() => {
    cancelSpeech();
    hideTimer();
  });

  function buildQueue(wordList: Word[]): Card[] {
    const picked = shuffle(wordList).slice(0, $englishMaxGame);
    const cards: Card[] = [];

    for (const w of picked) {
      // ~50% chance to show correct pairing, ~50% wrong
      if (Math.random() < 0.5) {
        // Correct pairing
        cards.push({
          word: w,
          shownText: primaryLang === 'cs' ? w.en : w.cz,
          isCorrect: true,
        });
      } else {
        // Wrong pairing — pick a random different word's translation
        const others = wordList.filter((x) => x.en !== w.en);
        if (others.length === 0) {
          cards.push({ word: w, shownText: primaryLang === 'cs' ? w.en : w.cz, isCorrect: true });
        } else {
          const decoy = others[Math.floor(Math.random() * others.length)];
          cards.push({
            word: w,
            shownText: primaryLang === 'cs' ? decoy.en : decoy.cz,
            isCorrect: false,
          });
        }
      }
    }

    return cards;
  }

  $effect(() => {
    queue = buildQueue(words);
    idx = 0;
    correct = 0;
    wrong = 0;
    answered = false;
    lastResult = null;
  });

  async function speakCard(card: Card) {
    const gen = ++speakGen;
    speaking = true;
    await speakWord(card.word, primaryLang);
    if (gen !== speakGen) return;
    await delay(200);
    if (gen !== speakGen) return;
    // Speak the shown translation in target language
    const tLang = primaryLang === 'cs' ? ('en' as const) : ('cs' as const);
    if (card.isCorrect) {
      await speakWord(card.word, tLang);
    } else {
      const decoyWord = words.find((w) =>
        tLang === 'en' ? w.en === card.shownText : w.cz === card.shownText,
      );
      if (decoyWord) {
        await speakWord(decoyWord, tLang);
      }
    }
    if (gen === speakGen) speaking = false;
  }

  onMount(() => {
    if (queue.length > 0) {
      speakCard(queue[0]);
    }
  });

  function questionWord(card: Card): string {
    return primaryLang === 'cs' ? card.word.cz : card.word.en;
  }

  async function answer(userSaidTrue: boolean) {
    if (locked || !current) return;
    answered = true;
    locked = true;
    speakGen++;
    speaking = false;
    cancelSpeech();

    const isRight = userSaidTrue === current.isCorrect;

    if (isRight) {
      correct++;
      lastResult = 'good';
      await delay(200);
      await speak(sounds.correct);
    } else {
      wrong++;
      lastResult = 'bad';
      await delay(200);
      await speak(sounds.correct_answer_is);
    }

    // Speak the correct translation
    await delay(300);
    await speakWord(current.word, primaryLang === 'cs' ? 'en' : 'cs');

    await delay(600);
    advanceToNext();
  }

  function advanceToNext() {
    const nextIdx = idx + 1;
    idx = nextIdx;
    answered = false;
    locked = false;
    lastResult = null;

    if (nextIdx >= queue.length) {
      stopTimer();
      goto(appUrl(categoryId, `results?correct=${correct}&total=${queue.length}`));
    } else {
      speakCard(queue[nextIdx]);
    }
  }
</script>

<ScoreBar>
  <div class="score-item"><span class="emoji">✅</span> {correct}</div>
  <div class="score-item"><span class="emoji">❌</span> {wrong}</div>
  <div class="score-item" data-testid="score-progress">
    <span class="emoji">📝</span>
    {idx + 1}/{queue.length}
  </div>
</ScoreBar>

<ProgressBar value={progress} />

{#if current}
  <button
    class="card"
    data-testid="truefalse-card"
    data-correct={current.isCorrect}
    class:good={lastResult === 'good'}
    class:bad={lastResult === 'bad'}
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
      data-testid="truefalse-true"
      onclick={() => answer(true)}
      disabled={answered}
    >
      ✅ Pravda
    </button>
    <button
      class="tf-btn false"
      data-testid="truefalse-false"
      onclick={() => answer(false)}
      disabled={answered}
    >
      ❌ Lež
    </button>
  </div>

  {#if lastResult}
    <div class="feedback" class:good={lastResult === 'good'} class:bad={lastResult === 'bad'}>
      {lastResult === 'good'
        ? '🎉 Správně!'
        : `😕 Špatně! Správně: ${primaryLang === 'cs' ? current.word.en : current.word.cz}`}
    </div>
  {/if}
{/if}

<style>
  .card {
    background: var(--card);
    border: 3px solid var(--border);
    border-radius: var(--radius);
    padding: 30px;
    box-shadow: var(--shadow);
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

  .card:hover {
    border-color: var(--blue);
  }

  .card.speaking {
    border-color: var(--purple);
    background: var(--speaking-bg);
    animation: speakPulse 0.5s ease-in-out infinite alternate;
  }

  .card.good {
    border-color: var(--green);
    background: var(--correct-bg);
  }
  .card.bad {
    border-color: var(--primary);
    background: var(--wrong-bg);
  }

  .card-question {
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.8rem;
    font-weight: 700;
    color: var(--primary);
    text-transform: uppercase;
    letter-spacing: 1px;
    margin-bottom: 4px;
  }
  .card-answer {
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.3rem;
    font-weight: 600;
    color: var(--text);
    letter-spacing: 1px;
    margin-bottom: 8px;
  }
  .card-hint {
    font-family: 'Nunito', sans-serif;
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
    border-radius: 16px;
    background: var(--card);
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.3rem;
    font-weight: 700;
    cursor: pointer;
    transition: all 0.2s;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.05);
  }

  .tf-btn:hover:not(:disabled) {
    transform: translateY(-3px);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
  }
  .tf-btn:active:not(:disabled) {
    transform: scale(0.96);
  }
  .tf-btn:disabled {
    opacity: 0.5;
    cursor: default;
  }

  .tf-btn.true {
    color: var(--green);
  }
  .tf-btn.true:hover:not(:disabled) {
    border-color: var(--green);
    background: var(--correct-bg);
  }
  .tf-btn.false {
    color: var(--primary);
  }
  .tf-btn.false:hover:not(:disabled) {
    border-color: var(--primary);
    background: var(--wrong-bg);
  }

  .feedback {
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.3rem;
    font-weight: 700;
    text-align: center;
    animation: fadeIn 0.3s;
  }
  .feedback.good {
    color: var(--green);
  }
  .feedback.bad {
    color: var(--primary);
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
