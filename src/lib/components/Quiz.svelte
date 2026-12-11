<script lang="ts">
  import type { GameResult } from '#lib/results.js';
  import { pickRound, quizOptions } from '#lib/games/english/rounds.js';
  import type { Word } from '#lib/content/types.js';
  import { speakWord, speak, cancelSpeech } from '#lib/speech/tts.js';
  import { sounds } from '#lib/data/sounds.js';
  import { delay, after } from '#lib/utils.js';
  import { destroySignal, runSteps, sequence } from '#lib/lifecycle.js';
  import { primaryLanguage } from '#lib/stores/game.js';
  import { subjectSettings } from '#lib/state/settings.svelte.js';
  import { onMount, onDestroy } from 'svelte';
  import { timer } from '#lib/state/timer.svelte.js';
  import ScoreBar from './ScoreBar.svelte';
  import ProgressBar from './ProgressBar.svelte';

  interface Props {
    words: Word[];
    /** Called once when the game ends; the route page navigates to the results. */
    onfinish: (result: GameResult) => void;
  }

  let { words, onfinish }: Props = $props();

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

  const destroyed = destroySignal();
  /** Reading the question or previewing an option: a newer one stops the older. */
  const reading = sequence(destroyed);
  /** The 10 s preselection reset. */
  const preselection = sequence(destroyed);

  let speaking = $state(false);

  async function speakQuestion(word: Word) {
    const signal = reading.start();
    speaking = true;
    await speakWord(word, primaryLang, signal);
    if (!signal.aborted) speaking = false;
  }

  // Primary = question language, target = answer language
  const primaryLang = $derived($primaryLanguage);
  const targetLang = $derived(primaryLang === 'cs' ? ('en' as const) : ('cs' as const));

  // Two-click/tap: first click previews + highlights blue, second confirms.
  // Reset after 10 seconds or when clicking a different option.
  let preselected = $state<string | null>(null);

  function clearPreselection() {
    preselected = null;
    preselection.stop();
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
      speaking = false;
      void speakWord(word, targetLang, reading.start());
      after(10000, () => (preselected = null), preselection.start());
    }
  }

  function answerText(w: Word): string {
    return targetLang === 'cs' ? w.cz : w.en;
  }
  function answerKey(w: Word): string {
    return w.id;
  }

  onMount(() => timer.start());
  onDestroy(() => {
    cancelSpeech();
    timer.hide();
  });

  /** Prepare data for a question at given index. Does NOT trigger speech. */
  function prepareQuestion(index: number) {
    if (index >= queue.length) return;
    const w = queue[index];
    options = quizOptions(w, words);
    answered = false;
    selected = '';
    feedback = null;
    clearPreselection();
  }

  // Starts once per mount; the route remounts the game with {#key} (plan 4.4).
  // svelte-ignore state_referenced_locally
  queue = pickRound(words, subjectSettings('english').get('max-game'));
  prepareQuestion(0);

  /** Speak the first question after component is mounted and rendered. */
  onMount(() => {
    if (queue.length > 0) {
      speakQuestion(queue[0]);
    }
  });

  function goToResults(c: number, t: number) {
    timer.stop();
    onfinish({ correct: c, total: t, mode: 'score' });
  }

  function advanceToNext() {
    const nextIdx = idx + 1;
    idx = nextIdx;
    if (nextIdx >= queue.length) {
      goToResults(correct, queue.length);
    } else {
      prepareQuestion(nextIdx);
      speakQuestion(queue[nextIdx]);
    }
  }

  /**
   * The answer always runs to the next question, whatever happens to its
   * speech; only leaving the game (destroyed) stops it.
   */
  async function submitAnswer(word: Word) {
    if (answered || !current) return;
    const question = current;
    answered = true;
    reading.stop();
    speaking = false;
    selected = answerKey(word);

    if (word.id === question.id) {
      correct++;
      feedback = { type: 'good', text: '🎉 Správně!' };
    } else {
      wrong++;
      feedback = { type: 'bad', text: `😕 Správně je: ${answerText(question).toUpperCase()}` };
    }
    const finished = await runSteps(destroyed, [
      () => delay(300, destroyed),
      () => speak(word.id === question.id ? sounds.correct : sounds.correct_answer_is, destroyed),
      () => delay(500, destroyed),
      () => speakWord(question, targetLang, destroyed),
      () => delay(800, destroyed),
    ]);
    if (finished) advanceToNext();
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
    data-word={current.id}
    class:speaking
    onclick={() => {
      if (current && !speaking && !answered) {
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
    {#each options as o (o.id)}
      <button
        class="option-btn"
        data-testid="quiz-option"
        data-word={o.id}
        class:correct={answered && o.id === current.id}
        class:wrong={answered && answerKey(o) === selected && o.id !== current.id}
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
