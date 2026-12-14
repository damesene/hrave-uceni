<script lang="ts">
  import type { GameResult } from '#lib/results.js';
  import { pickRound, quizOptions } from '#lib/games/english/rounds.js';
  import type { Word } from '#lib/content/types.js';
  import { speakWord, cancelSpeech } from '#lib/speech/tts.js';
  import { playEffect } from '#lib/audio/effects.js';
  import { delay, after } from '#lib/utils.js';
  import { destroySignal, runSteps, sequence } from '#lib/lifecycle.js';
  import { reader } from '#lib/speech/reader.svelte.js';
  import { primaryLanguage } from '#lib/state/language.svelte.js';
  import { onMount, onDestroy } from 'svelte';
  import { timer } from '#lib/state/timer.svelte.js';
  import Feedback from './Feedback.svelte';
  import GameProgress from './GameProgress.svelte';
  import { judged, type RoundResult } from '#lib/progress.js';
  import { englishDirection, englishItem } from '#lib/progress/items.js';
  import { PRACTICE_VARIANT } from '#lib/progress/practice.js';
  import type { QuizRound } from '#lib/games/practice.js';
  import { gameRecorder } from '#lib/state/recorder.js';
  import { partStrip, type RoundPart } from './round-part.js';

  type Props = {
    /** The answers' pool (distractors); without `rounds`, also the questions. */
    words: Word[];
    /** Called once when the game ends; the route page navigates to the results. */
    onfinish: (result: GameResult) => void;
    /** The word set played (a unit's id, `custom`): recorded as the game's variant, for its stars. */
    wordSet?: string;
  } & (
    | {
        /** Words in a round (setting `max-game`). */
        maxWords: number;
        rounds?: undefined;
        recordAs?: undefined;
        part?: undefined;
      }
    | {
        /**
         * A practice round (accounts plan, A13): these questions in this order,
         * each in its own language (not the primary-language setting);
         * recorded as practice.
         */
        rounds: QuizRound[];
        maxWords?: undefined;
        /** The variant the rounds are recorded with (default practice; the garden's `garden`). */
        recordAs?: string;
        /** A question of a mixed round: its host records, times and counts (`RoundPart`). */
        part?: RoundPart;
      }
  );

  let { words, onfinish, maxWords, wordSet, rounds, recordAs, part }: Props = $props();

  let queue = $state<Word[]>([]);
  let idx = $state(0);
  /** Each question's answer, for the progress pills. */
  let results = $state.raw<RoundResult[]>([]);
  /** Right first tries: read from the pills, so the score and the pills cannot differ. */
  const correct = $derived(results.filter((r) => r === 'right').length);
  let options = $state<Word[]>([]);

  let answered = $state(false);
  let selected = $state('');
  let feedback = $state<{ type: 'good' | 'bad'; text: string; word?: string } | null>(null);

  const current = $derived<Word | null>(idx < queue.length ? queue[idx] : null);

  const destroyed = destroySignal();
  /** Answers and the result, for a logged-in child (no-op otherwise). */
  // The word set of this mount: a new word set remounts the game.
  // svelte-ignore state_referenced_locally
  const record =
    part?.record ?? gameRecorder('english:quiz', rounds ? (recordAs ?? PRACTICE_VARIANT) : wordSet);
  /** Reading the question or previewing an option: a newer one stops the older. */
  const cardReader = reader<string>(destroyed);
  /** The 10 s preselection reset. */
  const preselection = sequence(destroyed);

  function speakQuestion(word: Word) {
    void cardReader.read('question', [(signal) => speakWord(word, primaryLang, signal)], {
      restart: true,
    });
  }

  // Primary = question language, target = answer language (a practice round: each question's own)
  const primaryLang = $derived(
    rounds ? (rounds[Math.min(idx, rounds.length - 1)]?.primary ?? 'cs') : primaryLanguage.value,
  );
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
      void cardReader.read(`option:${word.id}`, [(signal) => speakWord(word, targetLang, signal)], {
        restart: true,
      });
      after(10000, () => (preselected = null), preselection.start());
    }
  }

  function answerText(w: Word): string {
    return targetLang === 'cs' ? w.cz : w.en;
  }
  function answerKey(w: Word): string {
    return w.id;
  }

  // A question of a mixed round: the host keeps the round's timer.
  onMount(() => {
    if (!part) timer.start();
  });
  onDestroy(() => {
    cancelSpeech();
    if (!part) timer.hide();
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
  queue = rounds ? rounds.map((r) => r.word) : pickRound(words, maxWords!);
  prepareQuestion(0);

  /** Speak the first question after component is mounted and rendered. */
  onMount(() => {
    if (queue.length > 0) {
      speakQuestion(queue[0]);
    }
  });

  function goToResults(c: number, t: number) {
    if (!part) timer.stop();
    const result: GameResult = { correct: c, total: t, mode: 'score' };
    record.recordGame(result);
    onfinish(result);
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
    cardReader.stop();
    selected = answerKey(word);

    record.recordAnswer(
      englishItem(question.id, englishDirection(primaryLang)),
      word.id === question.id,
      idx,
      answerText(word),
    );
    if (word.id === question.id) {
      results = judged(results, idx, 'right');
      feedback = { type: 'good', text: '🎉 Správně!' };
    } else {
      results = judged(results, idx, 'wrong');
      feedback = { type: 'bad', text: '😕 Správně je:', word: answerText(question).toUpperCase() };
    }
    const finished = await runSteps(destroyed, [
      () => delay(300, destroyed),
      () => playEffect(word.id === question.id ? 'correct' : 'wrong', destroyed),
      () => delay(500, destroyed),
      () => speakWord(question, targetLang, destroyed),
      () => delay(800, destroyed),
    ]);
    if (finished) advanceToNext();
  }
</script>

<GameProgress
  {...partStrip(part, results, queue.length, idx)}
  label="Otázka"
  attached
  frame={feedback ? (feedback.type === 'good' ? 'right' : 'wrong') : undefined}
  speaking={cardReader.isReading('question')}
/>

{#if current}
  <button
    class="question-card glass joined"
    data-testid="quiz-question"
    data-word={current.id}
    class:is-right={feedback?.type === 'good'}
    class:is-wrong={feedback?.type === 'bad'}
    class:speaking={cardReader.isReading('question')}
    onclick={() => {
      if (current && !cardReader.isReading('question') && !answered) {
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
      {primaryLang === 'cs' ? 'Jak se řekne anglicky' : 'Jak se řekne česky'}
      <span class="question-word">„{primaryLang === 'cs' ? current.cz : current.en}“</span>?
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
        class:is-right={answered && o.id === current.id}
        class:is-wrong={answered && answerKey(o) === selected && o.id !== current.id}
        class:disabled={answered}
        class:preselected={!answered && preselected === answerKey(o)}
        class:is-chosen={!answered && preselected === answerKey(o)}
        class:is-off={answered && o.id !== current.id && answerKey(o) !== selected}
        onclick={() => handleOptionClick(o)}
      >
        <span class="mini-sound">🔊</span>
        {answerText(o).toUpperCase()}
      </button>
    {/each}
  </div>

  {#if !answered}
    <div class="hover-hint">👆 Ťukni pro poslech, ťukni znovu pro potvrzení</div>
  {/if}

  {#if feedback}
    <div class="feedback-slot">
      <Feedback
        kind={feedback.type === 'good' ? 'right' : 'info'}
        testid="quiz-feedback"
        text={feedback.text}
        answer={feedback.word}
      />
    </div>
  {/if}
{/if}

<style>
  /* Under the progress strip (GameProgress attached): one card, the strip its top. */
  .question-card.joined {
    border-top: 0;
    border-radius: 0 0 var(--radius) var(--radius);
  }

  .question-card {
    --glass-border-width: 3px;
    border-radius: var(--radius);
    padding: 30px;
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
  /* Hover only where there is a pointer that hovers: a tap leaves :hover on a
     touch screen, and the card would keep a blue frame after its reading. */
  @media (hover: hover) {
    .question-card:hover {
      border-color: var(--hover-border);
    }
  }

  /* After the answer the card carries the result, as in True/False. */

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
    font-family: var(--font-display);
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
    border-radius: var(--radius-md);
    background: var(--card);
    font-family: var(--font-display);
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
  @media (hover: hover) {
    .option-btn:not(.preselected):hover {
      border-color: var(--hover-border);
      transform: translateY(-2px);
      box-shadow: 0 6px 20px rgba(0, 0, 0, 0.1);
    }
  }
  .option-btn .mini-sound {
    font-size: 1rem;
    opacity: 0.45;
  }
  /* Picked once, not yet confirmed: the shared .is-chosen, lifted a little. */
  .option-btn.preselected {
    transform: translateY(-2px);
  }
  .option-btn.correct {
    animation: popCorrect 0.4s ease;
  }
  .option-btn.wrong {
    animation: shake 0.4s ease;
  }
  /* Answered: no more taps; the options not chosen are out of play (.is-off). */
  .option-btn.disabled {
    pointer-events: none;
  }

  /* The word asked about: the primary-language style of every game. */
  .question-word {
    color: var(--word-primary);
    font-weight: 700;
  }

  .hover-hint {
    font-family: var(--font-body);
    font-size: var(--fs-md);
    color: var(--text-light);
    text-align: center;
    margin-bottom: 8px;
  }

  /* The feedback chip (Feedback) under the options. */
  .feedback-slot {
    min-height: 44px;
    display: flex;
    align-items: center;
    justify-content: center;
    margin-bottom: 10px;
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
