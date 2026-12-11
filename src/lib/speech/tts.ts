import type { Word } from '#lib/data/words.js';

// --- Types ---

export type Language = 'en' | 'cs';

export interface Sound {
  id: string;
  language: Language;
  text: string;
}

// --- Voice setup ---

// Absent outside browsers (unit tests) and in browsers without Web Speech.
const synth: SpeechSynthesis | null = globalThis.speechSynthesis ?? null;
let bestEnVoice: SpeechSynthesisVoice | null = null;
let bestCzVoice: SpeechSynthesisVoice | null = null;
let currentAudio: HTMLAudioElement | null = null;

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
    cz: bestCzVoice ? strip(bestCzVoice.name) : '—',
  };
}

if (synth) {
  synth.onvoiceschanged = loadVoices;
  loadVoices();
}

// --- Internal playback ---

const langToLocale: Record<Language, string> = { en: 'en-US', cs: 'cs-CZ' };

function playAudioFile(src: string): Promise<boolean> {
  return new Promise((resolve) => {
    const audio = new Audio(src);
    currentAudio = audio;

    audio.onended = () => {
      currentAudio = null;
      resolve(true);
    };
    audio.onerror = () => {
      currentAudio = null;
      resolve(false);
    };
    audio.play().catch(() => {
      currentAudio = null;
      resolve(false);
    });
  });
}

function synthSpeak(text: string, lang: Language): Promise<void> {
  return new Promise((resolve) => {
    if (!synth) {
      resolve();
      return;
    }
    synth.cancel();

    const u = new SpeechSynthesisUtterance(text);
    u.lang = langToLocale[lang];

    const isEn = lang === 'en';
    u.voice = (isEn ? bestEnVoice : bestCzVoice) ?? null;
    u.rate = isEn ? 0.85 : 0.95;
    u.pitch = isEn ? 1.05 : 1.0;

    let resolved = false;
    const done = () => {
      if (!resolved) {
        resolved = true;
        resolve();
      }
    };

    u.onend = done;
    u.onerror = done;
    synth.speak(u);
    setTimeout(done, 6000);
  });
}

async function playWithFallback(audioSrc: string, text: string, lang: Language): Promise<void> {
  cancelSpeech();
  const played = await playAudioFile(audioSrc);
  if (!played) {
    await synthSpeak(text, lang);
  }
}

// --- Public API ---

/** Path of the pre-generated audio for a vocabulary word: /audio/words/{key}_{lang}.mp3 */
export function wordAudioPath(word: Word, lang: Language): string {
  const key = word.en.toLowerCase().replace(/\s+/g, '-');
  return `/audio/words/${key}_${lang}.mp3`;
}

/** Path of the pre-generated audio for a system sound: /audio/system/{key}_{lang}.mp3 */
export function soundAudioPath(sound: Sound): string {
  const key = sound.id.replace(/_/g, '-');
  return `/audio/system/${key}_${sound.language}.mp3`;
}

/** Speak a vocabulary word. */
export function speakWord(word: Word, lang: Language): Promise<void> {
  const text = lang === 'en' ? word.en : word.cz;
  return playWithFallback(wordAudioPath(word, lang), text, lang);
}

/** Speak a system sound (UI phrases). */
export function speak(sound: Sound): Promise<void> {
  return playWithFallback(soundAudioPath(sound), sound.text, sound.language);
}

export function cancelSpeech() {
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.currentTime = 0;
    currentAudio = null;
  }
  if (synth) synth.cancel();
}
