import { wordAudioPath, spokenText } from '#lib/audio/keys.js';
import type { Word } from '#lib/content/types.js';

// --- Types ---

export type Language = 'en' | 'cs';

// --- Voice setup ---

// Absent outside browsers (unit tests) and in browsers without Web Speech.
const synth: SpeechSynthesis | null = globalThis.speechSynthesis ?? null;
let bestEnVoice: SpeechSynthesisVoice | null = null;
let bestCzVoice: SpeechSynthesisVoice | null = null;

function voiceScore(v: SpeechSynthesisVoice): number {
  const n = v.name.toLowerCase();
  if (n.includes('natural') || n.includes('neural') || n.includes('wavenet')) return 100;
  if (n.includes('online')) return 90;
  if (n.includes('google')) return 80;
  if (n.includes('microsoft') && n.includes('online')) return 75;
  if (n.includes('microsoft')) return 50;
  if (n.includes('enhanced') || n.includes('premium')) return 45;
  if (n.includes('compact') || n.includes('espeak')) return 5;
  return 20;
}

function pickBestVoice(langPrefix: string): SpeechSynthesisVoice | null {
  if (!synth) return null;
  const matching = synth.getVoices().filter((v) => v.lang.startsWith(langPrefix));
  if (!matching.length) return null;
  matching.sort((a, b) => voiceScore(b) - voiceScore(a));
  return matching[0];
}

export function loadVoices() {
  if (!synth) return;
  if (!synth.getVoices().length) return;
  bestEnVoice = pickBestVoice('en');
  bestCzVoice = pickBestVoice('cs');
  console.log('🔊 EN:', bestEnVoice?.name, '| CZ:', bestCzVoice?.name);
}

export function getVoiceInfo(): { en: string; cz: string } | null {
  if (!bestEnVoice) return null;
  const strip = (s: string) => s.replace(/Microsoft |Google /g, '');
  return {
    en: strip(bestEnVoice.name),
    cz: bestCzVoice ? strip(bestCzVoice.name) : '-',
  };
}

if (synth) {
  synth.onvoiceschanged = loadVoices;
  loadVoices();
}

// --- Internal playback ---

const langToLocale: Record<Language, string> = { en: 'en-US', cs: 'cs-CZ' };

/** Web Speech can miss its end event; a phrase is taken as done after this. */
const SYNTH_TIMEOUT_MS = 6000;

/**
 * How a phrase ended:
 * - `done`: it was played to the end
 * - `cancelled`: newer speech, `cancelSpeech()` or the caller's signal stopped it
 * - `failed`: neither the audio file nor Web Speech could play it
 */
export type SpeakStatus = 'done' | 'cancelled' | 'failed';

interface Playback {
  audio: HTMLAudioElement | null;
  finish(status: SpeakStatus): void;
}

/** The phrase playing now. Event handlers of older phrases see they are stale and do nothing. */
let current: Playback | null = null;

/** Plays the file at `src`, or with Web Speech when it fails; `src` null goes to Web Speech at once. */
function play(
  src: string | null,
  text: string,
  lang: Language,
  signal?: AbortSignal,
): Promise<SpeakStatus> {
  cancelSpeech();
  if (signal?.aborted) return Promise.resolve('cancelled');

  return new Promise((resolve) => {
    let settled = false;
    let synthTimer: ReturnType<typeof setTimeout> | undefined;
    const playback: Playback = { audio: null, finish };
    const isCurrent = () => current === playback;

    function finish(status: SpeakStatus) {
      if (settled) return;
      settled = true;
      clearTimeout(synthTimer);
      signal?.removeEventListener('abort', onAbort);
      if (isCurrent()) current = null;
      resolve(status);
    }

    function onAbort() {
      if (isCurrent()) cancelSpeech();
      else finish('cancelled');
    }

    function fallback() {
      if (!isCurrent()) return;
      playback.audio = null;
      if (!synth) {
        finish('failed');
        return;
      }
      synth.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = langToLocale[lang];
      const isEn = lang === 'en';
      u.voice = (isEn ? bestEnVoice : bestCzVoice) ?? null;
      u.rate = isEn ? 0.85 : 0.95;
      u.pitch = isEn ? 1.05 : 1.0;
      u.onend = () => {
        if (isCurrent()) finish('done');
      };
      u.onerror = (e: SpeechSynthesisErrorEvent) => {
        if (!isCurrent()) return;
        finish(e.error === 'canceled' || e.error === 'interrupted' ? 'cancelled' : 'failed');
      };
      synthTimer = setTimeout(() => finish('done'), SYNTH_TIMEOUT_MS);
      synth.speak(u);
    }

    signal?.addEventListener('abort', onAbort, { once: true });
    current = playback;

    if (src === null) {
      fallback();
      return;
    }
    let audio: HTMLAudioElement;
    try {
      audio = new Audio(src);
    } catch {
      fallback();
      return;
    }
    playback.audio = audio;
    const audioIsCurrent = () => isCurrent() && playback.audio === audio;
    audio.onended = () => {
      if (audioIsCurrent()) finish('done');
    };
    audio.onerror = () => {
      if (audioIsCurrent()) fallback();
    };
    audio.play().catch((err: unknown) => {
      if (!audioIsCurrent()) return;
      // A play() interrupted by pause() is a stop, not a missing file.
      if (err instanceof DOMException && err.name === 'AbortError') cancelSpeech();
      else fallback();
    });
  });
}

// --- Public API ---

/**
 * Speak a vocabulary word. Any earlier phrase is cancelled first. Pass a signal
 * to stop it when the caller goes away (aborting resolves it as `cancelled`).
 */
export function speakWord(word: Word, lang: Language, signal?: AbortSignal): Promise<SpeakStatus> {
  return play(wordAudioPath(word, lang), spokenText(word, lang), lang, signal);
}

/**
 * Speak any text with Web Speech only (no audio file), for phrases put together
 * at run time such as a time in words. Same rules as `speakWord`: earlier speech
 * is cancelled, the signal stops it; `failed` without Web Speech.
 */
export function speakText(
  text: string,
  lang: Language,
  signal?: AbortSignal,
): Promise<SpeakStatus> {
  return play(null, text, lang, signal);
}

/** Stops whatever is playing; its promise resolves as `cancelled`. */
export function cancelSpeech(): void {
  const playback = current;
  current = null;
  if (playback?.audio) {
    playback.audio.pause();
    playback.audio.currentTime = 0;
  }
  synth?.cancel();
  playback?.finish('cancelled');
}
