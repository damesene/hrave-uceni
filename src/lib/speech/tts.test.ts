import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Word } from '#lib/content/types.js';

type Handler = (() => void) | null;

/** Audio whose outcome each test controls: end(), fail() or a rejected play(). */
class FakeAudio {
  static all: FakeAudio[] = [];
  static playRejection: unknown = null;
  onended: Handler = null;
  onerror: Handler = null;
  paused = true;
  currentTime = 0;
  constructor(public src: string) {
    FakeAudio.all.push(this);
  }
  play(): Promise<void> {
    this.paused = false;
    return FakeAudio.playRejection ? Promise.reject(FakeAudio.playRejection) : Promise.resolve();
  }
  pause() {
    this.paused = true;
  }
  end() {
    this.onended?.();
  }
  fail() {
    this.onerror?.();
  }
}

interface FakeUtterance {
  text: string;
  onend: Handler;
  onerror: ((e: { error: string }) => void) | null;
}

function fakeSynth() {
  const spoken: FakeUtterance[] = [];
  return {
    spoken,
    onvoiceschanged: null,
    getVoices: () => [],
    cancel: vi.fn(),
    speak: (u: FakeUtterance) => spoken.push(u),
  };
}

const word: Word = {
  id: 'pencil-case',
  en: 'pencil case',
  cz: 'penál',
  emoji: '👝',
  ipa: 'ˈpensl keɪs',
};

async function load(synth: ReturnType<typeof fakeSynth> | undefined) {
  vi.resetModules();
  vi.stubGlobal('Audio', FakeAudio);
  vi.stubGlobal('speechSynthesis', synth);
  vi.stubGlobal(
    'SpeechSynthesisUtterance',
    class {
      lang = '';
      voice = null;
      rate = 1;
      pitch = 1;
      onend = null;
      onerror = null;
      constructor(public text: string) {}
    },
  );
  return import('./tts.js');
}

/** Lets pending promise callbacks (play() results) run. */
const settle = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  FakeAudio.all = [];
  FakeAudio.playRejection = null;
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('speakWord', () => {
  it('plays the word file and resolves done when it ends', async () => {
    const tts = await load(fakeSynth());
    const result = tts.speakWord(word, 'en');
    expect(FakeAudio.all[0].src).toBe('/audio/words/pencil-case_en.mp3');
    FakeAudio.all[0].end();
    await expect(result).resolves.toBe('done');
  });

  it('is cancelled by newer speech, which still plays', async () => {
    const tts = await load(fakeSynth());
    const first = tts.speakWord(word, 'en');
    const second = tts.speakWord(word, 'cs');
    await expect(first).resolves.toBe('cancelled');
    expect(FakeAudio.all[0].paused).toBe(true);
    FakeAudio.all[1].end();
    await expect(second).resolves.toBe('done');
  });

  it('ignores events of audio that is no longer current', async () => {
    const synth = fakeSynth();
    const tts = await load(synth);
    const first = tts.speakWord(word, 'en');
    const second = tts.speakWord(word, 'cs');
    FakeAudio.all[0].end();
    FakeAudio.all[0].fail();
    await expect(first).resolves.toBe('cancelled');
    // A stale error must not make Web Speech say the old word over the new one.
    expect(synth.spoken).toHaveLength(0);
    FakeAudio.all[1].end();
    await expect(second).resolves.toBe('done');
  });

  it('is cancelled by cancelSpeech()', async () => {
    const tts = await load(fakeSynth());
    const result = tts.speakWord(word, 'en');
    tts.cancelSpeech();
    await expect(result).resolves.toBe('cancelled');
  });

  it('is cancelled when its signal aborts, and stops the audio', async () => {
    const tts = await load(fakeSynth());
    const controller = new AbortController();
    const result = tts.speakWord(word, 'en', controller.signal);
    controller.abort();
    await expect(result).resolves.toBe('cancelled');
    expect(FakeAudio.all[0].paused).toBe(true);
  });

  it('does not play at all with an aborted signal', async () => {
    const tts = await load(fakeSynth());
    const controller = new AbortController();
    controller.abort();
    await expect(tts.speakWord(word, 'en', controller.signal)).resolves.toBe('cancelled');
    expect(FakeAudio.all).toHaveLength(0);
  });

  it('aborting an older phrase signal does not stop newer speech', async () => {
    const tts = await load(fakeSynth());
    const controller = new AbortController();
    const first = tts.speakWord(word, 'en', controller.signal);
    const second = tts.speakWord(word, 'cs');
    controller.abort();
    await expect(first).resolves.toBe('cancelled');
    expect(FakeAudio.all[1].paused).toBe(false);
    FakeAudio.all[1].end();
    await expect(second).resolves.toBe('done');
  });

  it('ignores a refused play() of audio that is no longer current', async () => {
    const synth = fakeSynth();
    const tts = await load(synth);
    FakeAudio.playRejection = new DOMException('no source', 'NotSupportedError');
    const first = tts.speakWord(word, 'en');
    FakeAudio.playRejection = null;
    const second = tts.speakWord(word, 'cs');
    await settle();
    await expect(first).resolves.toBe('cancelled');
    expect(synth.spoken).toHaveLength(0);
    FakeAudio.all[1].end();
    await expect(second).resolves.toBe('done');
  });

  it('stops listening to its signal once finished', async () => {
    const tts = await load(fakeSynth());
    const controller = new AbortController();
    const remove = vi.spyOn(controller.signal, 'removeEventListener');
    const result = tts.speakWord(word, 'en', controller.signal);
    FakeAudio.all[0].end();
    await expect(result).resolves.toBe('done');
    expect(remove).toHaveBeenCalledWith('abort', expect.any(Function));
  });

  it('treats an AbortError from play() as cancelled, without Web Speech', async () => {
    const synth = fakeSynth();
    const tts = await load(synth);
    FakeAudio.playRejection = new DOMException('interrupted by pause()', 'AbortError');
    await expect(tts.speakWord(word, 'en')).resolves.toBe('cancelled');
    expect(synth.spoken).toHaveLength(0);
  });

  it('falls back to Web Speech when the file fails', async () => {
    const synth = fakeSynth();
    const tts = await load(synth);
    const result = tts.speakWord(word, 'cs');
    FakeAudio.all[0].fail();
    expect(synth.spoken.map((u) => u.text)).toEqual(['penál']);
    synth.spoken[0].onend?.();
    await expect(result).resolves.toBe('done');
  });

  it('falls back to Web Speech when play() is refused', async () => {
    const synth = fakeSynth();
    const tts = await load(synth);
    FakeAudio.playRejection = new DOMException('no autoplay', 'NotAllowedError');
    const result = tts.speakWord(word, 'en');
    await settle();
    expect(synth.spoken.map((u) => u.text)).toEqual(['pencil case']);
    synth.spoken[0].onend?.();
    await expect(result).resolves.toBe('done');
  });

  it('falls back once when play() is refused and the file also reports an error', async () => {
    const synth = fakeSynth();
    const tts = await load(synth);
    FakeAudio.playRejection = new DOMException('no source', 'NotSupportedError');
    void tts.speakWord(word, 'en');
    await settle();
    FakeAudio.all[0].fail();
    expect(synth.spoken).toHaveLength(1);
  });

  it('fails when the file fails and there is no Web Speech', async () => {
    const tts = await load(undefined);
    const result = tts.speakWord(word, 'en');
    FakeAudio.all[0].fail();
    await expect(result).resolves.toBe('failed');
  });

  it('fails on a Web Speech error, but is cancelled on an interruption', async () => {
    const synth = fakeSynth();
    const tts = await load(synth);
    const failing = tts.speakWord(word, 'en');
    FakeAudio.all[0].fail();
    synth.spoken[0].onerror?.({ error: 'synthesis-failed' });
    await expect(failing).resolves.toBe('failed');

    const interrupted = tts.speakWord(word, 'en');
    FakeAudio.all[1].fail();
    synth.spoken[1].onerror?.({ error: 'interrupted' });
    await expect(interrupted).resolves.toBe('cancelled');
  });

  it('takes Web Speech as done when its end event never comes', async () => {
    vi.useFakeTimers();
    const synth = fakeSynth();
    const tts = await load(synth);
    const result = tts.speakWord(word, 'en');
    FakeAudio.all[0].fail();
    vi.advanceTimersByTime(6000);
    await expect(result).resolves.toBe('done');
  });

  it('cancels Web Speech of a cancelled phrase', async () => {
    const synth = fakeSynth();
    const tts = await load(synth);
    const result = tts.speakWord(word, 'en');
    FakeAudio.all[0].fail();
    synth.cancel.mockClear();
    tts.cancelSpeech();
    expect(synth.cancel).toHaveBeenCalled();
    await expect(result).resolves.toBe('cancelled');
  });
});

describe('speakText', () => {
  it('says the text with a Czech Web Speech voice, without any audio file', async () => {
    const synth = fakeSynth();
    const tts = await load(synth);
    const result = tts.speakText('jedna hodina třicet minut odpoledne', 'cs');
    expect(FakeAudio.all).toHaveLength(0);
    expect(synth.spoken.map((u) => u.text)).toEqual(['jedna hodina třicet minut odpoledne']);
    expect((synth.spoken[0] as unknown as { lang: string }).lang).toBe('cs-CZ');
    synth.spoken[0].onend?.();
    await expect(result).resolves.toBe('done');
  });

  it('fails without Web Speech', async () => {
    const tts = await load(undefined);
    await expect(tts.speakText('tři hodiny', 'cs')).resolves.toBe('failed');
  });

  it('is cancelled by its signal, by newer speech and by cancelSpeech()', async () => {
    const synth = fakeSynth();
    const tts = await load(synth);
    const controller = new AbortController();
    const first = tts.speakText('tři hodiny', 'cs', controller.signal);
    controller.abort();
    await expect(first).resolves.toBe('cancelled');
    expect(synth.cancel).toHaveBeenCalled();

    const second = tts.speakText('čtyři hodiny', 'cs');
    const third = tts.speakText('pět hodin', 'cs');
    await expect(second).resolves.toBe('cancelled');
    // The stale end event of the older phrase does not finish the newer one.
    synth.spoken[1].onend?.();
    tts.cancelSpeech();
    await expect(third).resolves.toBe('cancelled');
  });

  it('does not speak with an aborted signal', async () => {
    const synth = fakeSynth();
    const tts = await load(synth);
    await expect(tts.speakText('tři hodiny', 'cs', AbortSignal.abort())).resolves.toBe('cancelled');
    expect(synth.spoken).toHaveLength(0);
  });
});
