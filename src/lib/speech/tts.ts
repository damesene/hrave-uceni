import { browser } from '$app/environment';

const synth = browser ? window.speechSynthesis ?? null : null;
let bestEnVoice: SpeechSynthesisVoice | null = null;
let bestCzVoice: SpeechSynthesisVoice | null = null;

function voiceScore(v: SpeechSynthesisVoice): number {
  const n = v.name.toLowerCase();
  if (n.includes('natural') || n.includes('neural') || n.includes('wavenet')) return 100;
  if (n.includes('online'))    return 90;
  if (n.includes('google'))    return 80;
  if (n.includes('microsoft') && n.includes('online')) return 75;
  if (n.includes('microsoft')) return 50;
  if (n.includes('enhanced') || n.includes('premium')) return 45;
  if (n.includes('compact') || n.includes('espeak'))   return 5;
  return 20;
}

function pickBestVoice(langPrefix: string): SpeechSynthesisVoice | null {
  if (!synth) return null;
  const matching = synth.getVoices().filter(v => v.lang.startsWith(langPrefix));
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

export function speak(text: string, lang: string): Promise<void> {
  return new Promise(resolve => {
    if (!synth) { resolve(); return; }
    synth.cancel();

    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang;

    const isEn = lang.startsWith('en');
    u.voice = (isEn ? bestEnVoice : bestCzVoice) ?? null;
    u.rate  = isEn ? 0.85 : 0.95;
    u.pitch = isEn ? 1.05 : 1.0;

    let resolved = false;
    const done = () => { if (!resolved) { resolved = true; resolve(); } };

    u.onend  = done;
    u.onerror = done;
    synth.speak(u);
    setTimeout(done, 6000);
  });
}

export function speakEn(text: string) { return speak(text, 'en-US'); }
export function speakCz(text: string) { return speak(text, 'cs-CZ'); }

export function cancelSpeech() {
  if (synth) synth.cancel();
}
