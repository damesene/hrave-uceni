/**
 * Browser fakes installed before any app code runs (page.addInitScript).
 * They make audio, speech synthesis and speech recognition deterministic and
 * instant, and record what was played so tests can assert on it.
 *
 * This function is serialized into the page: it must not reference anything
 * outside its own body.
 */
export function installFakes(): void {
  type Handler = (() => void) | null;

  const audioLog: string[] = [];

  class FakeAudio {
    src: string;
    currentTime = 0;
    paused = true;
    onended: Handler = null;
    onerror: Handler = null;

    constructor(src = '') {
      this.src = src;
    }

    play(): Promise<void> {
      this.paused = false;
      audioLog.push(new URL(this.src, location.href).pathname);
      // Finish on a microtask, like a very short clip; a paused clip never ends.
      queueMicrotask(() => {
        if (this.paused) return;
        this.paused = true;
        this.onended?.();
      });
      return Promise.resolve();
    }

    pause(): void {
      this.paused = true;
    }
  }

  interface FakeUtterance {
    text: string;
    onend: Handler;
    onerror: Handler;
  }

  const synthLog: string[] = [];
  const fakeSynth = {
    onvoiceschanged: null as Handler,
    getVoices: () => [],
    cancel: () => {},
    speak(u: FakeUtterance) {
      synthLog.push(u.text);
      queueMicrotask(() => u.onend?.());
    },
  };

  /**
   * Web Audio that records instead of sounding. An effect schedules all its
   * oscillators at once, so oscillators created in one task are one effect;
   * each is logged as the MIDI notes of its oscillators, sorted.
   */
  const effectLog: number[][] = [];
  let openEffect: number[] | null = null;

  class FakeParam {
    value = 0;
    setValueAtTime(v: number) {
      this.value = v;
    }
    exponentialRampToValueAtTime() {}
  }

  class FakeNode {
    connect<T>(node: T): T {
      return node;
    }
  }

  class FakeOscillator extends FakeNode {
    type = 'sine';
    frequency = new FakeParam();
    start(): void {
      if (!openEffect) {
        const effect: number[] = [];
        openEffect = effect;
        effectLog.push(effect);
        queueMicrotask(() => {
          effect.sort((a, b) => a - b);
          openEffect = null;
        });
      }
      openEffect.push(Math.round(69 + 12 * Math.log2(this.frequency.value / 440)));
    }
    stop(): void {}
  }

  class FakeAudioContext {
    state = 'running';
    currentTime = 0;
    destination = new FakeNode();
    createOscillator() {
      return new FakeOscillator();
    }
    createGain() {
      return Object.assign(new FakeNode(), { gain: new FakeParam() });
    }
    resume(): Promise<void> {
      return Promise.resolve();
    }
  }

  class FakeRecognition {
    lang = '';
    continuous = false;
    interimResults = false;
    maxAlternatives = 1;
    onresult: ((e: unknown) => void) | null = null;
    onerror: ((e: unknown) => void) | null = null;
    onend: Handler = null;

    start(): void {
      // Like the real API: starting twice throws InvalidStateError.
      if (fakeRecognition.active === this) {
        throw new DOMException('recognition has already started', 'InvalidStateError');
      }
      fakeRecognition.active = this;
    }

    abort(): void {
      if (fakeRecognition.active === this) fakeRecognition.active = null;
      queueMicrotask(() => this.onend?.());
    }
  }

  const fakeRecognition = {
    active: null as FakeRecognition | null,
    /** Simulates the child saying something; alternatives are best first. */
    say(...alternatives: string[]) {
      const r = fakeRecognition.active;
      if (!r) throw new Error('Speech recognition is not listening');
      fakeRecognition.active = null;
      const results = [alternatives.map((transcript) => ({ transcript, confidence: 0.9 }))];
      r.onresult?.({ results });
      r.onend?.();
    },
    /** Simulates a recognition error such as 'no-speech' or 'not-allowed'. */
    fail(error: string) {
      const r = fakeRecognition.active;
      if (!r) throw new Error('Speech recognition is not listening');
      fakeRecognition.active = null;
      r.onerror?.({ error });
      r.onend?.();
    },
  };

  Object.assign(window, {
    Audio: FakeAudio,
    AudioContext: FakeAudioContext,
    webkitAudioContext: FakeAudioContext,
    SpeechRecognition: FakeRecognition,
    webkitSpeechRecognition: FakeRecognition,
    __audioLog: audioLog,
    __synthLog: synthLog,
    __effectLog: effectLog,
    __recognition: fakeRecognition,
  });
  Object.defineProperty(window, 'speechSynthesis', { value: fakeSynth, configurable: true });
  Object.defineProperty(window, 'SpeechSynthesisUtterance', {
    value: class {
      text: string;
      lang = '';
      voice = null;
      rate = 1;
      pitch = 1;
      onend: Handler = null;
      onerror: Handler = null;
      constructor(text: string) {
        this.text = text;
      }
    },
    configurable: true,
  });

  // No animations or transitions: tests assert on end states, not on motion.
  const style = document.createElement('style');
  style.textContent =
    '*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;' +
    'transition-duration:0s!important;transition-delay:0s!important}';
  document.addEventListener('DOMContentLoaded', () => document.head.append(style));
}
