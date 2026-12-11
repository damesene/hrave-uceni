<script lang="ts">
  import type { Word } from '#lib/data/words.js';
  import { speakWord, speak, cancelSpeech } from '#lib/speech/tts.js';
  import { sounds } from '#lib/data/sounds.js';
  import { shuffle, delay } from '#lib/utils.js';
  import { getRecognitionConstructor, type Recognition } from '#lib/speech/recognition.js';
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
  let locked = $state(false);
  let lastResult = $state<'good' | 'bad' | null>(null);
  let feedback = $state<string>('');
  let canRetry = $state(false);
  let scored = $state(false);

  const current = $derived<Word | null>(idx < queue.length ? queue[idx] : null);
  const progress = $derived(queue.length > 0 ? idx / queue.length : 0);

  const primaryLang = $derived($primaryLanguage);

  let speaking = $state(false);
  let speakGen = 0;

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
        feedback = '🤷 Nic jsem neslyšel — zkus to znovu';
      } else if (event.error === 'not-allowed') {
        feedback = '🎤 Povol prosím přístup k mikrofonu';
        supported = false;
      }
    };

    recognition.onend = () => {
      listening = false;
    };
  }

  onMount(() => {
    initRecognition();
    loadDictionary();
    startTimer();
  });

  onDestroy(() => {
    cancelSpeech();
    hideTimer();
    if (recognition) {
      recognition.abort();
      recognition = null;
    }
  });

  async function speakCard(word: Word) {
    const gen = ++speakGen;
    speaking = true;
    await speakWord(word, primaryLang);
    if (gen === speakGen) speaking = false;
  }

  $effect(() => {
    const q = shuffle(words).slice(0, $englishMaxGame);
    queue = q;
    idx = 0;
    correct = 0;
    wrong = 0;
    locked = false;
    lastResult = null;
    feedback = '';
    transcript = '';
    canRetry = false;
    scored = false;
  });

  onMount(() => {
    if (queue.length > 0) {
      speakCard(queue[0]);
    }
  });

  function normalize(s: string): string {
    return s
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  // IPA lookup: maps english word → IPA from vocabulary + dictionary.json
  // Used to check if speech recognition returned a homophone (e.g. "I" for "eye")
  let wordToIpa = $state(new Map<string, string>());

  async function loadDictionary() {
    const map = new Map<string, string>();
    // Add vocabulary words
    for (const w of words) {
      if (w.ipa) map.set(normalize(w.en), w.ipa);
    }
    // Add dictionary words
    try {
      const resp = await fetch('/dictionary.json');
      if (resp.ok) {
        const data: { en: string; ipa: string }[] = await resp.json();
        for (const entry of data) {
          map.set(normalize(entry.en), entry.ipa);
        }
      }
    } catch {
      /* dictionary not available, vocab-only matching */
    }
    wordToIpa = map;
  }

  function matchesWord(transcript: string, word: Word): boolean {
    const t = normalize(transcript);
    const e = normalize(word.en);
    if (t === e) return true;
    if (!word.ipa) return false;
    const transcriptIpa = wordToIpa.get(t);
    return transcriptIpa === word.ipa;
  }

  function startListening() {
    if (!recognition || listening || locked) return;
    cancelSpeech();
    speakGen++;
    speaking = false;
    transcript = '';
    feedback = '';
    listening = true;
    try {
      recognition.start();
    } catch {
      // Recognition might already be running
      listening = false;
    }
  }

  async function checkAnswer(alternatives: string[]) {
    if (locked || !current) return;
    locked = true;

    const isCorrect = alternatives.some((alt) => matchesWord(alt, current));

    if (isCorrect) {
      if (!scored) {
        correct++;
        scored = true;
      }
      lastResult = 'good';
      feedback = `🎉 Správně! "${current.en}"`;
      await delay(300);
      await speak(sounds.correct);
      await delay(1000);
      advanceToNext();
    } else {
      if (!scored) {
        wrong++;
        scored = true;
      }
      lastResult = 'bad';
      feedback = `😕 Slyšel jsem: "${transcript}" — správně je: "${current.en}"`;
      await delay(300);
      await speak(sounds.correct_answer_is);
      await delay(300);
      await speakWord(current, 'en');
      canRetry = true;
      locked = false;
    }
  }

  function retryWord() {
    canRetry = false;
    lastResult = null;
    feedback = '';
    transcript = '';
    startListening();
  }

  function continueToNext() {
    advanceToNext();
  }

  function skipWord() {
    if (locked || !current) return;
    locked = true;
    if (recognition && listening) {
      recognition.abort();
      listening = false;
    }

    wrong++;
    lastResult = 'bad';
    feedback = `⏭️ Přeskočeno — správně je: "${current.en}"`;

    (async () => {
      await delay(300);
      await speakWord(current!, 'en');
      await delay(1000);
      advanceToNext();
    })();
  }

  function advanceToNext() {
    const nextIdx = idx + 1;
    idx = nextIdx;
    locked = false;
    lastResult = null;
    feedback = '';
    transcript = '';
    canRetry = false;
    scored = false;

    if (nextIdx >= queue.length) {
      stopTimer();
      goto(appUrl(categoryId, `results?correct=${correct}&total=${queue.length}`));
    } else {
      speakCard(queue[nextIdx]);
    }
  }

  function questionText(word: Word): string {
    return primaryLang === 'cs' ? word.cz : word.en;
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

{#if !supported}
  <div class="unsupported" data-testid="speech-unsupported">
    <div class="unsupported-icon">🎤</div>
    <div class="unsupported-text">
      Tvůj prohlížeč nepodporuje rozpoznávání řeči.<br />
      Zkus Chrome nebo Edge.
    </div>
  </div>
{:else if current}
  <button
    class="card"
    data-testid="speech-card"
    data-word={current.en}
    class:good={lastResult === 'good'}
    class:bad={lastResult === 'bad'}
    class:speaking
    onclick={() => !locked && !speaking && speakCard(current)}
  >
    <div class="card-emoji">{current.emoji}</div>
    <div class="card-question">{questionText(current)}</div>
    <div class="card-hint">Řekni anglicky toto slovo 🇬🇧</div>
  </button>

  <div class="actions">
    {#if canRetry}
      <button class="retry-btn" data-testid="speech-retry" onclick={retryWord}>
        🔄 Zkus znovu
      </button>
      <button class="skip-btn" data-testid="speech-continue" onclick={continueToNext}>
        ➡️ Pokračuj
      </button>
    {:else}
      <button
        class="mic-btn"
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

      <button class="skip-btn" data-testid="speech-skip" onclick={skipWord} disabled={locked}>
        ⏭️ Přeskoč
      </button>
    {/if}
  </div>

  {#if feedback}
    <div class="feedback" class:good={lastResult === 'good'} class:bad={lastResult === 'bad'}>
      {feedback}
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

  .card-emoji {
    font-size: 5rem;
    margin-bottom: 8px;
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

  .card-hint {
    font-family: 'Nunito', sans-serif;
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

  .mic-btn {
    flex: 1;
    padding: 20px;
    border: 3px solid var(--green);
    border-radius: 16px;
    background: var(--correct-bg);
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.3rem;
    font-weight: 700;
    color: var(--green);
    cursor: pointer;
    transition: all 0.2s;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.05);
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
  }

  .mic-btn:hover:not(:disabled) {
    transform: translateY(-3px);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
    background: var(--correct-bg);
  }
  .mic-btn:active:not(:disabled) {
    transform: scale(0.96);
  }
  .mic-btn:disabled {
    opacity: 0.5;
    cursor: default;
  }

  .mic-btn.listening {
    border-color: var(--primary);
    background: var(--wrong-bg);
    color: var(--primary);
    animation: listenPulse 1s ease-in-out infinite;
  }

  .mic-icon {
    font-size: 1.5rem;
  }
  .mic-icon.pulse {
    animation: bounce 0.6s ease-in-out infinite;
  }

  .retry-btn {
    flex: 1;
    padding: 20px;
    border: 3px solid var(--blue);
    border-radius: 16px;
    background: var(--hover-bg);
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.3rem;
    font-weight: 700;
    color: var(--blue);
    cursor: pointer;
    transition: all 0.2s;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.05);
  }

  .retry-btn:hover {
    transform: translateY(-3px);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
    background: var(--hover-bg);
  }
  .retry-btn:active {
    transform: scale(0.96);
  }

  .skip-btn {
    padding: 20px;
    border: 3px solid var(--border);
    border-radius: 16px;
    background: var(--card);
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.1rem;
    font-weight: 600;
    color: var(--text-light);
    cursor: pointer;
    transition: all 0.2s;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.05);
  }

  .skip-btn:hover:not(:disabled) {
    transform: translateY(-3px);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
    border-color: var(--text-light);
  }
  .skip-btn:active:not(:disabled) {
    transform: scale(0.96);
  }
  .skip-btn:disabled {
    opacity: 0.5;
    cursor: default;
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

  .unsupported {
    text-align: center;
    padding: 40px 20px;
  }
  .unsupported-icon {
    font-size: 4rem;
    margin-bottom: 16px;
  }
  .unsupported-text {
    font-family: 'Nunito', sans-serif;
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
    .mic-btn {
      font-size: 1.1rem;
      padding: 16px;
    }
    .skip-btn {
      font-size: 0.95rem;
      padding: 16px;
    }
  }
</style>
