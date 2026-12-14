<script lang="ts">
  import type { GameResult } from '#lib/results.js';
  import { ipaLookup, matchesSpoken } from '#lib/games/english/speech.js';
  import { pickRound } from '#lib/games/english/rounds.js';
  import type { DictionaryEntry, Word } from '#lib/content/types.js';
  import { speakWord, cancelSpeech } from '#lib/speech/tts.js';
  import { playEffect } from '#lib/audio/effects.js';
  import { delay } from '#lib/utils.js';
  import { destroySignal, runSteps } from '#lib/lifecycle.js';
  import { reader } from '#lib/speech/reader.svelte.js';
  import { getRecognitionConstructor, type Recognition } from '#lib/speech/recognition.js';
  import { primaryLanguage } from '#lib/state/language.svelte.js';
  import { onMount, onDestroy } from 'svelte';
  import { timer } from '#lib/state/timer.svelte.js';
  import Feedback from './Feedback.svelte';
  import GameProgress from './GameProgress.svelte';
  import { judged, type RoundResult } from '#lib/progress.js';
  import { englishItem } from '#lib/progress/items.js';
  import { gameRecorder } from '#lib/state/recorder.js';

  interface Props {
    /** Words in a round (setting `max-game`). */
    maxWords: number;
    words: Word[];
    /** Called once when the game ends; the route page navigates to the results. */
    onfinish: (result: GameResult) => void;
    /** Extra words the child may say, for homophone matching (loaded by the page). */
    dictionary: DictionaryEntry[];
    /** The word set played (a unit's id, `custom`): recorded as the game's variant, for its stars. */
    wordSet?: string;
  }

  let { words, onfinish, dictionary, maxWords, wordSet }: Props = $props();

  let queue = $state<Word[]>([]);
  let idx = $state(0);
  /** Each word's first answer (a skip is wrong), for the progress pills. */
  let results = $state.raw<RoundResult[]>([]);
  /** Right first tries: read from the pills, so the score and the pills cannot differ. */
  const correct = $derived(results.filter((r) => r === 'right').length);
  let locked = $state(false);
  let lastResult = $state<'good' | 'bad' | null>(null);
  let feedback = $state<string>('');
  /** The right word, named after a wrong answer or a skip. */
  let rightWord = $state('');
  let canRetry = $state(false);
  let scored = $state(false);

  const current = $derived<Word | null>(idx < queue.length ? queue[idx] : null);

  const primaryLang = $derived(primaryLanguage.value);

  const destroyed = destroySignal();
  /** Answers and the result, for a logged-in child (no-op otherwise). */
  // The word set of this mount: a new word set remounts the game.
  // svelte-ignore state_referenced_locally
  const record = gameRecorder('english:speech', wordSet);
  /** Reading the card: listening or an answer stops it. */
  const cardReader = reader<'card'>(destroyed);

  // Speech recognition state
  let listening = $state(false);
  let transcript = $state('');
  let recognition: Recognition | null = null;
  let supported = $state(true);

  function initRecognition() {
    const SpeechRecognition = getRecognitionConstructor();
    if (!SpeechRecognition) {
      supported = false;
      return;
    }

    recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.maxAlternatives = 5;

    recognition.onresult = (event) => {
      if (locked || !current) return;

      // Collect all alternatives
      const alternatives: string[] = [];
      for (let i = 0; i < event.results[0].length; i++) {
        alternatives.push(event.results[0][i].transcript.trim().toLowerCase());
      }

      transcript = alternatives[0];
      listening = false;
      checkAnswer(alternatives);
    };

    recognition.onerror = (event) => {
      listening = false;
      if (event.error === 'no-speech') {
        feedback = '🤷 Nic jsem neslyšel, zkus to znovu';
      } else if (event.error === 'not-allowed') {
        feedback = '🎤 Povol prosím přístup k mikrofonu';
        supported = false;
      } else if (event.error === 'network' || event.error === 'service-not-allowed') {
        // The browser has the API but no recognition service behind it (some
        // Chromium-based browsers on desktop); offline, the same error is temporary.
        if (navigator.onLine === false) feedback = '📡 Chybí připojení k internetu, zkus to znovu';
        else supported = false;
      }
    };

    recognition.onend = () => {
      listening = false;
    };
  }

  onMount(() => {
    initRecognition();
    timer.start();
  });

  onDestroy(() => {
    cancelSpeech();
    timer.hide();
    if (recognition) {
      recognition.abort();
      recognition = null;
    }
  });

  function speakCard(word: Word) {
    void cardReader.read('card', [(signal) => speakWord(word, primaryLang, signal)], {
      restart: true,
    });
  }

  // Starts once per mount; the route remounts the game with {#key} (plan 4.4).
  // svelte-ignore state_referenced_locally
  queue = pickRound(words, maxWords);

  onMount(() => {
    if (queue.length > 0) {
      speakCard(queue[0]);
    }
  });

  // English text → IPA, to accept a homophone the recognition returned (e.g. "I" for "eye").
  const lookup = $derived(ipaLookup(words, dictionary));

  function startListening() {
    if (!recognition || listening || locked) return;
    cardReader.stop();
    transcript = '';
    feedback = '';
    rightWord = '';
    listening = true;
    try {
      recognition.start();
    } catch {
      // Recognition might already be running
      listening = false;
    }
  }

  /** Runs to its end (next word, or retry offered); only leaving the game stops it. */
  async function checkAnswer(alternatives: string[]) {
    if (locked || !current) return;
    const word = current;
    locked = true;

    const isCorrect = alternatives.some((alt) => matchesSpoken(alt, word, lookup));

    record.recordAnswer(englishItem(word.id, 'say'), isCorrect, idx, alternatives[0]);
    if (isCorrect) {
      if (!scored) {
        results = judged(results, idx, 'right');
        scored = true;
      }
      lastResult = 'good';
      feedback = `🎉 Správně! „${word.en}“`;
      const finished = await runSteps(destroyed, [
        () => delay(300, destroyed),
        () => playEffect('correct', destroyed),
        () => delay(1000, destroyed),
      ]);
      if (finished) advanceToNext();
    } else {
      if (!scored) {
        results = judged(results, idx, 'wrong');
        scored = true;
      }
      lastResult = 'bad';
      feedback = `😕 Slyšel jsem: „${transcript}“. Správně je:`;
      rightWord = `„${word.en}“`;
      const finished = await runSteps(destroyed, [
        () => delay(300, destroyed),
        () => playEffect('wrong', destroyed),
        () => delay(300, destroyed),
        () => speakWord(word, 'en', destroyed),
      ]);
      if (!finished) return;
      canRetry = true;
      locked = false;
    }
  }

  function retryWord() {
    canRetry = false;
    lastResult = null;
    feedback = '';
    rightWord = '';
    transcript = '';
    startListening();
  }

  function continueToNext() {
    advanceToNext();
  }

  function skipWord() {
    if (locked || !current) return;
    const word = current;
    locked = true;
    cardReader.stop();
    if (recognition && listening) {
      recognition.abort();
      listening = false;
    }

    results = judged(results, idx, 'wrong');
    record.recordAnswer(englishItem(word.id, 'say'), false, idx);
    lastResult = 'bad';
    feedback = '⏭️ Přeskočeno. Správně je:';
    rightWord = `„${word.en}“`;

    void runSteps(destroyed, [
      () => delay(300, destroyed),
      () => speakWord(word, 'en', destroyed),
      () => delay(1000, destroyed),
    ]).then((finished) => {
      if (finished) advanceToNext();
    });
  }

  function advanceToNext() {
    const nextIdx = idx + 1;
    idx = nextIdx;
    locked = false;
    lastResult = null;
    feedback = '';
    rightWord = '';
    transcript = '';
    canRetry = false;
    scored = false;

    if (nextIdx >= queue.length) {
      timer.stop();
      const result: GameResult = { correct, total: queue.length, mode: 'score' };
      record.recordGame(result);
      onfinish(result);
    } else {
      speakCard(queue[nextIdx]);
    }
  }

  function questionText(word: Word): string {
    return primaryLang === 'cs' ? word.cz : word.en;
  }
</script>

<GameProgress
  {results}
  count={queue.length}
  current={idx}
  label="Slovíčko"
  attached={supported}
  frame={lastResult ? (lastResult === 'good' ? 'right' : 'wrong') : undefined}
  speaking={cardReader.isReading('card')}
/>

{#if !supported}
  <div class="unsupported" data-testid="speech-unsupported">
    <div class="unsupported-icon">🎤</div>
    <div class="unsupported-text">Tvůj prohlížeč nepodporuje rozpoznávání řeči.</div>
  </div>
{:else if current}
  <button
    class="card glass joined"
    data-testid="speech-card"
    data-word={current.id}
    data-answer={current.en}
    class:is-right={lastResult === 'good'}
    class:is-wrong={lastResult === 'bad'}
    class:speaking={cardReader.isReading('card')}
    onclick={() => !locked && !cardReader.isReading('card') && speakCard(current)}
  >
    <div class="card-emoji">{current.emoji}</div>
    <div class="card-question">{questionText(current)}</div>
    <div class="card-hint">Řekni anglicky toto slovo 🇬🇧</div>
  </button>

  <div class="actions">
    {#if canRetry}
      <button class="btn btn-primary btn-lg" data-testid="speech-retry" onclick={retryWord}>
        🔄 Zkus znovu
      </button>
      <button
        class="btn btn-secondary btn-lg"
        data-testid="speech-continue"
        onclick={continueToNext}
      >
        ➡️ Pokračuj
      </button>
    {:else}
      <button
        class="btn btn-primary btn-lg mic-btn"
        data-testid="speech-mic"
        class:listening
        onclick={startListening}
        disabled={locked || listening}
      >
        {#if listening}
          <span class="mic-icon pulse">🎤</span> Poslouchám…
        {:else}
          <span class="mic-icon">🎤</span> Mluv
        {/if}
      </button>

      <button
        class="btn btn-secondary btn-lg"
        data-testid="speech-skip"
        onclick={skipWord}
        disabled={locked}
      >
        ⏭️ Přeskoč
      </button>
    {/if}
  </div>

  {#if feedback}
    <Feedback
      kind={lastResult === 'good' ? 'right' : 'info'}
      testid="speech-feedback"
      text={feedback}
      answer={rightWord || undefined}
    />
  {/if}
{/if}

<style>
  /* Under the progress strip (GameProgress attached): one card, the strip its top. */
  .card.joined {
    border-top: 0;
    border-radius: 0 0 var(--radius) var(--radius);
  }

  .card {
    --glass-border-width: 3px;
    border-radius: var(--radius);
    padding: 30px;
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

  .card-emoji {
    font-size: 5rem;
    margin-bottom: 8px;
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

  .card-hint {
    font-family: var(--font-body);
    font-size: 0.9rem;
    color: var(--text-light);
  }

  .actions {
    display: flex;
    gap: 16px;
    justify-content: center;
    width: 100%;
    max-width: 400px;
    margin: 0 auto 16px;
  }

  /* Mluv is the primary action, Přeskoč the secondary one: the same height, never wrapped. */
  .actions .btn {
    flex: 1;
    min-width: 0;
    white-space: nowrap;
    gap: 8px;
  }

  /* Listening (the button is off meanwhile): its own look, not the disabled grey. */
  .mic-btn.listening {
    --btn-bg: var(--wrong-bg);
    --btn-fg: var(--primary);
    cursor: default;
    animation: listenPulse 1s ease-in-out infinite;
  }

  .mic-icon {
    font-size: 1.25rem;
  }
  .mic-icon.pulse {
    animation: bounce 0.6s ease-in-out infinite;
  }

  @keyframes listenPulse {
    0%,
    100% {
      box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.3);
    }
    50% {
      box-shadow: 0 0 0 12px rgba(239, 68, 68, 0);
    }
  }

  .unsupported {
    text-align: center;
    padding: 40px 20px;
  }
  .unsupported-icon {
    font-size: 4rem;
    margin-bottom: 16px;
  }
  .unsupported-text {
    font-family: var(--font-body);
    font-size: 1.1rem;
    color: var(--text-light);
    line-height: 1.6;
  }

  @media (max-width: 500px) {
    .card-emoji {
      font-size: 3.5rem;
    }
    .card-question {
      font-size: 1.4rem;
    }
    .actions {
      gap: 10px;
    }
    .actions .btn {
      padding-inline: 12px;
    }
  }
</style>
