/**
 * Short feedback sounds (right, wrong, game finished), synthesized in the
 * browser with Web Audio: no files. They are not speech, so `cancelSpeech()`
 * leaves them alone; a caller's signal stops them.
 */
import { delay } from '#lib/utils.js';

/**
 * `hoot`: the owl's "hú hú" trick in the nest; `cheer`, `twinkle`, `boogie`
 * and `whirl`: the other tricks (src/lib/nest/tricks.ts), each its own.
 */
export type Effect =
  'correct' | 'wrong' | 'finish' | 'hoot' | 'cheer' | 'twinkle' | 'boogie' | 'whirl';

/** One tone of an effect. Times are in seconds from the start of the effect. */
export interface Note {
  /** When it starts. */
  at: number;
  /** Pitch as a MIDI note number (69 = A4 = 440 Hz). */
  midi: number;
  type: 'sine' | 'triangle';
  /** Decay length: the gain falls to silence at `at + dur`. */
  dur: number;
  /** Peak gain. */
  gain: number;
  /** A quieter sine overtone at this multiple of the pitch (half as long, a quarter as loud). */
  over?: number;
}

/** The notes of each effect. */
export const EFFECTS: Record<Effect, readonly Note[]> = {
  // "Xylofon": three rising wooden tones.
  correct: [76, 79, 84].map((midi, i) => ({
    at: i * 0.09,
    midi,
    type: 'sine',
    dur: 0.35,
    gain: 0.3,
    over: 4,
  })),
  // "Marimba dolů": two warm tones down.
  wrong: [
    { at: 0, midi: 72, type: 'sine', dur: 0.3, gain: 0.32, over: 4 },
    { at: 0.16, midi: 69, type: 'sine', dur: 0.45, gain: 0.32, over: 4 },
  ],
  // "Hú hú": two soft, low owl calls, the second a step lower.
  hoot: [
    { at: 0, midi: 67, type: 'sine', dur: 0.32, gain: 0.3 },
    { at: 0.42, midi: 64, type: 'sine', dur: 0.5, gain: 0.3 },
  ],
  // "Hurá": a quick rising arpeggio and a high bell (the wave).
  cheer: [72, 76, 79, 84].map((midi, i) => ({
    at: i * 0.08,
    midi,
    type: 'triangle',
    dur: i === 3 ? 0.5 : 0.16,
    gain: 0.2,
  })),
  // "Cink": two bright bells, high and higher (the wink).
  twinkle: [
    { at: 0, midi: 88, type: 'sine', dur: 0.3, gain: 0.18, over: 2 },
    { at: 0.14, midi: 93, type: 'sine', dur: 0.45, gain: 0.18, over: 2 },
  ],
  // "Hopsa": a bouncy bass and tune, up and down (the dance).
  boogie: [60, 67, 64, 72, 67, 76].map((midi, i) => ({
    at: i * 0.15,
    midi,
    type: 'triangle',
    dur: 0.14,
    gain: i % 2 ? 0.16 : 0.22,
  })),
  // "Fíí": a quick slide of tones up and back down (the spin).
  whirl: [67, 71, 74, 79, 83, 79, 74].map((midi, i) => ({
    at: i * 0.06,
    midi,
    type: 'sine',
    dur: 0.12,
    gain: 0.18,
  })),
  // "Fanfára": three short tones and a higher one, then a long chord.
  finish: [
    ...[72, 72, 72, 79].map((midi, i) => ({
      at: i * 0.13,
      midi,
      type: 'triangle' as const,
      dur: i === 3 ? 0.25 : 0.12,
      gain: 0.22,
    })),
    ...[76, 79, 84].map((midi) => ({
      at: 0.62,
      midi,
      type: 'triangle' as const,
      dur: 1.1,
      gain: 0.16,
    })),
  ],
};

/** Envelope: rise to the peak in ATTACK, then fall to FLOOR (silence) by the end. */
export const ATTACK = 0.005;
export const FLOOR = 0.0001;
/** An oscillator stops this long after its envelope has ended. */
export const TAIL = 0.05;

/** A single oscillator to schedule. */
export interface Voice {
  at: number;
  frequency: number;
  type: 'sine' | 'triangle';
  dur: number;
  gain: number;
}

/** Hz of a MIDI note. */
export const frequency = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

/** The oscillators of an effect: each note, followed by its overtone if it has one. */
export function voices(effect: Effect): Voice[] {
  return EFFECTS[effect].flatMap((n) => {
    const main: Voice = {
      at: n.at,
      frequency: frequency(n.midi),
      type: n.type,
      dur: n.dur,
      gain: n.gain,
    };
    if (!n.over) return [main];
    const overtone: Voice = {
      at: n.at,
      frequency: main.frequency * n.over,
      type: 'sine',
      dur: n.dur * 0.5,
      gain: n.gain * 0.25,
    };
    return [main, overtone];
  });
}

/** Seconds from the start of an effect until its last oscillator has stopped. */
export function effectLength(effect: Effect): number {
  return Math.max(...voices(effect).map((v) => v.at + v.dur + TAIL));
}

/** Notes start this much after "now", so a busy device does not clip the attack. */
const LEAD = 0.01;
/** How long a context may take to start before an effect is skipped. */
const RESUME_WAIT = 1000;

/**
 * How an effect ended: `done` when it has played to the end, `cancelled` when
 * the signal aborted, `failed` when it could not sound (no Web Audio, or a
 * context that did not start).
 */
export type EffectStatus = 'done' | 'cancelled' | 'failed';

type AudioContextClass = new () => AudioContext;

let context: AudioContext | null = null;
/** The context did not start within RESUME_WAIT; cleared once it runs. */
let stuck = false;

/** The shared context, created on first use; null without Web Audio. */
function audioContext(): AudioContext | null {
  if (context) return context;
  const g = globalThis as {
    AudioContext?: AudioContextClass;
    webkitAudioContext?: AudioContextClass;
  };
  const Ctor = g.AudioContext ?? g.webkitAudioContext;
  if (!Ctor) return null;
  try {
    context = new Ctor();
  } catch {
    return null;
  }
  return context;
}

function schedule(ctx: AudioContext, voice: Voice, start: number): OscillatorNode {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  const t0 = start + voice.at;
  o.type = voice.type;
  o.frequency.setValueAtTime(voice.frequency, t0);
  g.gain.setValueAtTime(FLOOR, t0);
  g.gain.exponentialRampToValueAtTime(voice.gain, t0 + ATTACK);
  g.gain.exponentialRampToValueAtTime(FLOOR, t0 + voice.dur);
  o.connect(g).connect(ctx.destination);
  o.start(t0);
  o.stop(t0 + voice.dur + TAIL);
  return o;
}

/**
 * Whether the context runs, starting it if needed. A new context is suspended
 * until its output device has started (slow over Bluetooth), and iOS
 * "interrupts" one when the app goes to the background. Before any user
 * gesture the browser will not start it at all: then the effect is skipped at
 * once, since notes scheduled on a stopped context would sound later, over
 * another effect.
 */
async function running(ctx: AudioContext, signal?: AbortSignal): Promise<boolean> {
  if (ctx.state === 'running') {
    stuck = false;
    return true;
  }
  if (globalThis.navigator?.userActivation?.hasBeenActive === false) return false;
  if (stuck) {
    // Waited in vain before: ask again, but do not hold up every answer.
    ctx.resume().catch(() => {});
    return false;
  }
  await Promise.race([ctx.resume().catch(() => {}), delay(RESUME_WAIT, signal)]);
  if (signal?.aborted) return false;
  // Read again: resume() changed it (TypeScript still holds the narrowed value).
  stuck = (ctx.state as AudioContextState) !== 'running';
  return !stuck;
}

/**
 * Plays an effect. Resolves `done` after its length (a timer, so a game never
 * stalls on audio), `cancelled` at once when `signal` aborts, which also
 * silences it, and `failed` where it cannot sound: no Web Audio, or a context
 * the browser keeps suspended.
 */
export async function playEffect(effect: Effect, signal?: AbortSignal): Promise<EffectStatus> {
  if (signal?.aborted) return 'cancelled';
  const ctx = audioContext();
  if (!ctx) return 'failed';
  if (!(await running(ctx, signal))) return signal?.aborted ? 'cancelled' : 'failed';
  if (signal?.aborted) return 'cancelled';

  let oscillators: OscillatorNode[];
  try {
    const start = ctx.currentTime + LEAD;
    oscillators = voices(effect).map((v) => schedule(ctx, v, start));
  } catch {
    return 'failed';
  }

  try {
    const status = await delay((LEAD + effectLength(effect)) * 1000, signal);
    return status === 'done' ? 'done' : 'cancelled';
  } finally {
    // Silences an aborted effect; after `done` the notes have stopped already.
    for (const o of oscillators) {
      try {
        o.stop();
      } catch {
        // already stopped
      }
    }
  }
}
