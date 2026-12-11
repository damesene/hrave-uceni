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

  let queue = $state<Word[]>([]);
  let idx = $state(0);
  let correct = $state(0);
  let wrong = $state(0);
  let options = $state<Word[]>([]);

  let answered = $state(false);
  let selected = $state('');
  let feedback = $state<{ type: 'good' | 'bad'; text: string } | null>(null);

  const current = $derived<Word | null>(idx < queue.length ? queue[idx] : null);
  const progress = $derived(queue.length > 0 ? idx / queue.length : 0);

  let speaking = $state(false);
  let speakGen = 0;

  async function speakQuestion(word: Word) {
    const gen = ++speakGen;
    speaking = true;
    await speakWord(word, primaryLang);
    if (gen === speakGen) speaking = false;
  }

  // Primary = question language, target = answer language
  const primaryLang = $derived($primaryLanguage);
  const targetLang = $derived(primaryLang === 'cs' ? ('en' as const) : ('cs' as const));

  // Two-click/tap: first click previews + highlights blue, second confirms.
  // Reset after 10 seconds or when clicking a different option.
  let preselected = $state<string | null>(null);
  let preselectedTimeout: ReturnType<typeof setTimeout> | null = null;

  function clearPreselection() {
    preselected = null;
    if (preselectedTimeout) {
      clearTimeout(preselectedTimeout);
      preselectedTimeout = null;
    }
  }

  function handleOptionClick(word: Word) {
    if (answered || !current) return;

    const key = answerKey(word);
    if (preselected === key) {
      // Second click/tap on same option → confirm
      clearPreselection();
      submitAnswer(word);
    } else {
      // First click/tap or different option → preselect + preview
      clearPreselection();
      preselected = key;
      speakGen++;
      speaking = false;
      speakWord(word, targetLang);
      // Auto-reset after 10 seconds
      preselectedTimeout = setTimeout(() => {
        preselected = null;
        preselectedTimeout = null;
      }, 10000);
    }
  }

  function answerText(w: Word): string {
    return targetLang === 'cs' ? w.cz : w.en;
  }
  function answerKey(w: Word): string {
    return w.en;
  } // unique key is always en

  onMount(startTimer);
  onDestroy(() => {
    cancelSpeech();
    hideTimer();
    clearPreselection();
  });

  /** Prepare data for a question at given index. Does NOT trigger speech. */
  function prepareQuestion(index: number, q: Word[]) {
    if (!q.length || index >= q.length) return;
    const w = q[index];
    const others = words.filter((x) => x.en !== w.en);
    options = shuffle([w, ...shuffle(others).slice(0, 3)]);
    answered = false;
    selected = '';
    feedback = null;
    clearPreselection();
  }

  /** Initialize game data when words change. */
  $effect(() => {
    const q = shuffle(words).slice(0, $englishMaxGame);
    queue = q;
    idx = 0;
    correct = 0;
    wrong = 0;
    prepareQuestion(0, q);
  });

  /** Speak the first question after component is mounted and rendered. */
  onMount(() => {
    if (queue.length > 0) {
      speakQuestion(queue[0]);
    }
  });

  function goToResults(c: number, t: number) {
    stopTimer();
    goto(appUrl(categoryId, `results?correct=${c}&total=${t}`));
  }

  function advanceToNext() {
    const nextIdx = idx + 1;
    idx = nextIdx;
    if (nextIdx >= queue.length) {
      goToResults(correct, queue.length);
    } else {
      prepareQuestion(nextIdx, queue);
      speakQuestion(queue[nextIdx]);
    }
  }

  async function submitAnswer(word: Word) {
    if (answered || !current) return;
    answered = true;
    speaking = false;
    selected = answerKey(word);

    if (word.en === current.en) {
      correct++;
      feedback = { type: 'good', text: '🎉 Správně!' };
      await delay(300);
      await speak(sounds.correct);
    } else {
      wrong++;
      feedback = { type: 'bad', text: `😕 Správně je: ${answerText(current).toUpperCase()}` };
      await delay(300);
      await speak(sounds.correct_answer_is);
    }

    await delay(500);
    await speakWord(current, targetLang);
    await delay(800);
    advanceToNext();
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
    class="question-card"
    data-testid="quiz-question"
    data-word={current.en}
    class:speaking
    onclick={() => {
      if (current && !speaking) {
        clearPreselection();
        speakQuestion(current);
      }
    }}
  >
    <div class="question-emoji">
      {#if primaryLang === 'cs' || answered}
        <span class="emoji-reveal" class:animate={primaryLang === 'en' && answered}>
          {current.emoji}
        </span>
      {:else}
        <span class="emoji-hidden">❓</span>
      {/if}
    </div>
    <div class="question-text">
      {primaryLang === 'cs'
        ? `Jak se řekne anglicky „${current.cz}"?`
        : `Jak se řekne česky „${current.en}"?`}
    </div>
  </button>

  <div class="options-grid" role="group">
    {#each options as o (o.en)}
      <button
        class="option-btn"
        data-testid="quiz-option"
        data-word={o.en}
        class:correct={answered && o.en === current.en}
        class:wrong={answered && answerKey(o) === selected && o.en !== current.en}
        class:disabled={answered}
        class:preselected={!answered && preselected === answerKey(o)}
        onclick={() => handleOptionClick(o)}
      >
        <span class="mini-sound">🔊</span>
        {answerText(o).toUpperCase()}
      </button>
    {/each}
  </div>

  <div class="hover-hint">👆 Klikni pro poslech, klikni znovu pro potvrzení</div>

  {#if feedback}
    <div class="feedback" class:good={feedback.type === 'good'} class:bad={feedback.type === 'bad'}>
      {feedback.text}
    </div>
  {/if}
{/if}

<style>
  .question-card {
    background: var(--card);
    border: 3px solid var(--border);
    border-radius: var(--radius);
    padding: 30px;
    box-shadow: var(--shadow);
    text-align: center;
    width: 100%;
    margin-bottom: 20px;
    cursor: pointer;
    font-family: inherit;
    transition:
      border-color 0.2s,
      background 0.2s,
      box-shadow 0.2s;
  }
  .question-card:hover {
    border-color: var(--blue);
  }

  .question-card.speaking {
    border-color: var(--purple);
    background: var(--speaking-bg);
    animation: speakPulse 0.5s ease-in-out infinite alternate;
  }

  .question-emoji {
    font-size: 5rem;
    margin-bottom: 10px;
  }
  .question-emoji .emoji-hidden {
    display: inline-block;
    animation: bounce 2s ease-in-out infinite;
  }
  .question-emoji .emoji-reveal {
    display: inline-block;
  }
  .question-emoji .emoji-reveal.animate {
    animation: emojiFlip 0.5s ease;
  }

  @keyframes emojiFlip {
    0% {
      transform: scale(0) rotateY(180deg);
      opacity: 0;
    }
    60% {
      transform: scale(1.2) rotateY(0deg);
      opacity: 1;
    }
    100% {
      transform: scale(1) rotateY(0deg);
      opacity: 1;
    }
  }
  .question-text {
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.4rem;
    color: var(--text);
    margin-bottom: 6px;
  }

  .options-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
    width: 100%;
    margin-bottom: 16px;
  }

  .option-btn {
    padding: 18px 12px;
    border: 3px solid var(--border);
    border-radius: 16px;
    background: var(--card);
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.25rem;
    font-weight: 600;
    color: var(--text);
    cursor: pointer;
    transition: all 0.2s;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.04);
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
  }
  .option-btn:hover {
    border-color: var(--blue);
    transform: translateY(-2px);
    box-shadow: 0 6px 20px rgba(0, 0, 0, 0.1);
  }
  .option-btn .mini-sound {
    font-size: 1rem;
    opacity: 0.45;
  }
  .option-btn.preselected {
    border-color: var(--blue);
    background: var(--hover-bg);
    transform: translateY(-2px);
    box-shadow: 0 6px 20px rgba(59, 130, 246, 0.15);
  }
  .option-btn.correct {
    border-color: var(--green);
    background: var(--correct-bg);
    animation: popCorrect 0.4s ease;
  }
  .option-btn.wrong {
    border-color: var(--primary);
    background: var(--wrong-bg);
    animation: shake 0.4s ease;
  }
  .option-btn.disabled {
    pointer-events: none;
    opacity: 0.6;
  }

  .hover-hint {
    font-family: 'Nunito', sans-serif;
    font-size: 0.85rem;
    color: var(--text-light);
    text-align: center;
    margin-bottom: 8px;
    opacity: 0.8;
  }

  .feedback {
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.5rem;
    font-weight: 700;
    min-height: 44px;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    margin-bottom: 10px;
    animation: fadeIn 0.3s;
  }
  .feedback.good {
    color: var(--green);
  }
  .feedback.bad {
    color: var(--primary);
  }

  @media (max-width: 500px) {
    .question-emoji {
      font-size: 3.5rem;
    }
    .options-grid {
      gap: 8px;
    }
    .option-btn {
      font-size: 1.05rem;
      padding: 14px 8px;
    }
  }
</style>
