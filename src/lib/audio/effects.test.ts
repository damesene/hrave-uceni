import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EFFECTS, effectLength, frequency, voices, type Effect } from './effects.js';

describe('effect data', () => {
  it('turns MIDI notes into Hz', () => {
    expect(frequency(69)).toBe(440);
    expect(frequency(81)).toBe(880);
    expect(frequency(72)).toBeCloseTo(523.25, 2);
  });

  it('has the notes the owner picked', () => {
    const notes = (e: Effect) => EFFECTS[e].map((n) => [n.at, n.midi, n.type, n.dur, n.gain]);
    expect(notes('correct')).toEqual([
      [0, 76, 'sine', 0.35, 0.3],
      [0.09, 79, 'sine', 0.35, 0.3],
      [0.18, 84, 'sine', 0.35, 0.3],
    ]);
    expect(notes('wrong')).toEqual([
      [0, 72, 'sine', 0.3, 0.32],
      [0.16, 69, 'sine', 0.45, 0.32],
    ]);
    expect(notes('finish')).toEqual([
      [0, 72, 'triangle', 0.12, 0.22],
      [0.13, 72, 'triangle', 0.12, 0.22],
      [0.26, 72, 'triangle', 0.12, 0.22],
      [0.39, 79, 'triangle', 0.25, 0.22],
      [0.62, 76, 'triangle', 1.1, 0.16],
      [0.62, 79, 'triangle', 1.1, 0.16],
      [0.62, 84, 'triangle', 1.1, 0.16],
    ]);
    expect(EFFECTS.correct.every((n) => n.over === 4)).toBe(true);
    expect(EFFECTS.wrong.every((n) => n.over === 4)).toBe(true);
    expect(EFFECTS.finish.every((n) => n.over === undefined)).toBe(true);
  });

  it('adds an overtone after each note that has one: sine, half as long, a quarter as loud', () => {
    const [first, overtone, second] = voices('wrong');
    expect(first).toEqual({ at: 0, frequency: frequency(72), type: 'sine', dur: 0.3, gain: 0.32 });
    expect(overtone).toEqual({
      at: 0,
      frequency: frequency(72) * 4,
      type: 'sine',
      dur: 0.15,
      gain: 0.08,
    });
    expect(second.frequency).toBe(frequency(69));
    expect(voices('correct')).toHaveLength(6);
    expect(voices('finish')).toHaveLength(7);
  });

  it('gives every trick its own short sound', () => {
    const tricks: Effect[] = ['cheer', 'twinkle', 'boogie', 'hoot', 'whirl'];
    const tunes = tricks.map((e) => EFFECTS[e].map((n) => n.midi).join());
    expect(new Set(tunes).size).toBe(tricks.length);
    for (const e of tricks) {
      expect(effectLength(e), e).toBeGreaterThan(0.4);
      expect(effectLength(e), e).toBeLessThanOrEqual(1.2);
      expect(EFFECTS[e].every((n) => n.gain <= 0.3)).toBe(true);
    }
    expect(EFFECTS.cheer.map((n) => n.midi)).toEqual([72, 76, 79, 84]);
    expect(voices('twinkle')).toHaveLength(4);
  });

  it('lasts until its last oscillator stops', () => {
    expect(effectLength('correct')).toBeCloseTo(0.18 + 0.35 + 0.05);
    expect(effectLength('wrong')).toBeCloseTo(0.16 + 0.45 + 0.05);
    expect(effectLength('finish')).toBeCloseTo(0.62 + 1.1 + 0.05);
  });
});

/** Records what an effect schedules. */
class FakeParam {
  calls: [string, number, number][] = [];
  setValueAtTime(v: number, t: number) {
    this.calls.push(['set', v, t]);
  }
  exponentialRampToValueAtTime(v: number, t: number) {
    this.calls.push(['ramp', v, t]);
  }
}

class FakeOscillator {
  type = 'sine';
  frequency = new FakeParam();
  started: number | null = null;
  stops: (number | undefined)[] = [];
  connect<T>(node: T): T {
    return node;
  }
  start(t: number) {
    this.started = t;
  }
  stop(t?: number) {
    this.stops.push(t);
  }
}

class FakeContext {
  static all: FakeContext[] = [];
  state = 'running';
  currentTime = 10;
  destination = {};
  oscillators: FakeOscillator[] = [];
  gains: { gain: FakeParam; connect: <T>(n: T) => T }[] = [];
  resume = vi.fn(() => Promise.resolve());
  constructor() {
    FakeContext.all.push(this);
  }
  createOscillator() {
    const o = new FakeOscillator();
    this.oscillators.push(o);
    return o;
  }
  createGain() {
    const g = { gain: new FakeParam(), connect: <T>(n: T) => n };
    this.gains.push(g);
    return g;
  }
}

async function load(ctor: unknown, name = 'AudioContext') {
  vi.resetModules();
  vi.stubGlobal('AudioContext', undefined);
  vi.stubGlobal('webkitAudioContext', undefined);
  vi.stubGlobal(name, ctor);
  return import('./effects.js');
}

describe('playEffect', () => {
  beforeEach(() => {
    FakeContext.all = [];
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('schedules every voice with its envelope and resolves done after the length', async () => {
    const fx = await load(FakeContext);
    let status: string | null = null;
    void fx.playEffect('wrong').then((s) => (status = s));
    await vi.advanceTimersByTimeAsync(0);
    const ctx = FakeContext.all[0];
    expect(ctx.oscillators.map((o) => o.frequency.calls[0][1])).toEqual(
      voices('wrong').map((v) => v.frequency),
    );
    const second = ctx.oscillators[2];
    // Notes start 10 ms after "now" (10 s on the fake clock).
    expect(second.started).toBeCloseTo(10.17);
    expect(second.stops[0]).toBeCloseTo(10.17 + 0.45 + 0.05);
    expect(ctx.gains[2].gain.calls).toEqual([
      ['set', 0.0001, expect.closeTo(10.17)],
      ['ramp', 0.32, expect.closeTo(10.175)],
      ['ramp', 0.0001, expect.closeTo(10.62)],
    ]);

    await vi.advanceTimersByTimeAsync(effectLength('wrong') * 1000);
    expect(status).toBeNull();
    await vi.advanceTimersByTimeAsync(20);
    expect(status).toBe('done');
    // Stopped again at the end: harmless when finished, silences notes a context held back.
    for (const o of ctx.oscillators) expect(o.stops).toHaveLength(2);
  });

  it('shares one context and plays once a suspended one resumes', async () => {
    const fx = await load(FakeContext);
    void fx.playEffect('correct');
    await vi.advanceTimersByTimeAsync(0);
    const ctx = FakeContext.all[0];
    expect(ctx.resume).not.toHaveBeenCalled();
    ctx.state = 'suspended';
    ctx.resume.mockImplementation(() => {
      ctx.state = 'running';
      return Promise.resolve();
    });
    void fx.playEffect('finish');
    await vi.advanceTimersByTimeAsync(0);
    expect(FakeContext.all).toHaveLength(1);
    expect(ctx.resume).toHaveBeenCalledOnce();
    expect(ctx.oscillators).toHaveLength(6 + 7);
  });

  /** A context in `state` whose resume() starts it after `ms` (never when null). */
  async function contextIn(state: string, ms: number | null) {
    const fx = await load(FakeContext);
    void fx.playEffect('correct');
    await vi.advanceTimersByTimeAsync(0);
    const ctx = FakeContext.all[0];
    const before = ctx.oscillators.length;
    // The page has had a gesture; the tests that need none stub it again.
    vi.stubGlobal('navigator', { userActivation: { hasBeenActive: true } });
    ctx.state = state;
    ctx.resume.mockImplementation(() =>
      ms === null
        ? new Promise<void>(() => {})
        : new Promise<void>((done) =>
            setTimeout(() => {
              ctx.state = 'running';
              done();
            }, ms),
          ),
    );
    return { fx, ctx, before };
  }

  it('waits for a context that starts slowly (Bluetooth), then plays', async () => {
    const { fx, ctx, before } = await contextIn('suspended', 600);
    const result = fx.playEffect('wrong');
    await vi.advanceTimersByTimeAsync(600);
    expect(ctx.oscillators.length).toBe(before + voices('wrong').length);
    await vi.advanceTimersByTimeAsync(1000);
    await expect(result).resolves.toBe('done');
  });

  it('restarts an interrupted context (iOS) and plays', async () => {
    const { fx, ctx, before } = await contextIn('interrupted', 50);
    const result = fx.playEffect('wrong');
    await vi.advanceTimersByTimeAsync(50);
    expect(ctx.oscillators.length).toBe(before + voices('wrong').length);
    await vi.advanceTimersByTimeAsync(1000);
    await expect(result).resolves.toBe('done');
  });

  it('skips an effect when the context does not start in time', async () => {
    const { fx, ctx, before } = await contextIn('suspended', null);
    const result = fx.playEffect('finish');
    await vi.advanceTimersByTimeAsync(1000);
    await expect(result).resolves.toBe('failed');
    expect(ctx.oscillators).toHaveLength(before);
  });

  it('after one vain wait, skips later effects at once until the context runs', async () => {
    const { fx, ctx, before } = await contextIn('suspended', null);
    const first = fx.playEffect('finish');
    await vi.advanceTimersByTimeAsync(1000);
    await expect(first).resolves.toBe('failed');
    let skipped: string | null = null;
    void fx.playEffect('wrong').then((r) => (skipped = r));
    await vi.advanceTimersByTimeAsync(0);
    expect(skipped).toBe('failed');
    expect(ctx.resume).toHaveBeenCalledTimes(2);
    expect(ctx.oscillators).toHaveLength(before);
    ctx.state = 'running';
    void fx.playEffect('wrong');
    await vi.advanceTimersByTimeAsync(0);
    ctx.state = 'suspended';
    // It ran, so the next suspension is waited for again, not skipped at once.
    let status: string | null = null;
    void fx.playEffect('wrong').then((r) => (status = r));
    await vi.advanceTimersByTimeAsync(500);
    expect(status).toBeNull();
    await vi.advanceTimersByTimeAsync(500);
    expect(status).toBe('failed');
  });

  // A quick second answer aborts the first effect's wait: that is no vain wait.
  it('an abort while waiting does not mark the context stuck', async () => {
    const { fx, ctx, before } = await contextIn('suspended', null);
    const controller = new AbortController();
    const first = fx.playEffect('finish', controller.signal);
    await vi.advanceTimersByTimeAsync(100);
    controller.abort();
    await expect(first).resolves.toBe('cancelled');
    let status: string | null = null;
    void fx.playEffect('wrong').then((r) => (status = r));
    await vi.advanceTimersByTimeAsync(500);
    expect(status).toBeNull();
    await vi.advanceTimersByTimeAsync(500);
    expect(status).toBe('failed');
    expect(ctx.oscillators).toHaveLength(before);
  });

  // Safari before 16.4 and older Firefox have no navigator.userActivation: a
  // results link opened directly waits, then skips; nothing sounds later.
  it('without userActivation, skips after the wait when the context will not start', async () => {
    const { fx, ctx, before } = await contextIn('suspended', null);
    vi.stubGlobal('navigator', {});
    const result = fx.playEffect('finish');
    await vi.advanceTimersByTimeAsync(999);
    expect(ctx.oscillators).toHaveLength(before);
    await vi.advanceTimersByTimeAsync(1);
    await expect(result).resolves.toBe('failed');
    expect(ctx.oscillators).toHaveLength(before);
  });

  it('skips an effect when resume() is refused', async () => {
    const { fx, ctx, before } = await contextIn('suspended', null);
    ctx.resume.mockImplementation(() => Promise.reject(new Error('closed')));
    await expect(fx.playEffect('finish')).resolves.toBe('failed');
    expect(ctx.oscillators).toHaveLength(before);
  });

  // A results link opened directly: no gesture yet, so the browser keeps audio
  // stopped. Notes scheduled then would sound later, over another effect.
  it('skips an effect at once before any user gesture', async () => {
    const { fx, ctx, before } = await contextIn('suspended', 0);
    vi.stubGlobal('navigator', { userActivation: { hasBeenActive: false } });
    await expect(fx.playEffect('finish')).resolves.toBe('failed');
    expect(ctx.resume).not.toHaveBeenCalled();
    expect(ctx.oscillators).toHaveLength(before);
  });

  it('is cancelled by an abort while it waits for the context', async () => {
    const { fx, ctx, before } = await contextIn('suspended', 600);
    const controller = new AbortController();
    const result = fx.playEffect('finish', controller.signal);
    await vi.advanceTimersByTimeAsync(100);
    controller.abort();
    await expect(result).resolves.toBe('cancelled');
    await vi.advanceTimersByTimeAsync(600);
    expect(ctx.oscillators).toHaveLength(before);
  });

  it('uses the webkit prefix', async () => {
    const fx = await load(FakeContext, 'webkitAudioContext');
    void fx.playEffect('correct');
    await vi.advanceTimersByTimeAsync(0);
    expect(FakeContext.all).toHaveLength(1);
  });

  it('stops its oscillators and resolves cancelled when the signal aborts', async () => {
    const fx = await load(FakeContext);
    const controller = new AbortController();
    const result = fx.playEffect('finish', controller.signal);
    await vi.advanceTimersByTimeAsync(100);
    controller.abort();
    await expect(result).resolves.toBe('cancelled');
    for (const o of FakeContext.all[0].oscillators) expect(o.stops).toHaveLength(2);
    expect(FakeContext.all[0].oscillators[0].stops[1]).toBeUndefined();
  });

  it('plays nothing for an aborted signal', async () => {
    const fx = await load(FakeContext);
    const controller = new AbortController();
    controller.abort();
    await expect(fx.playEffect('correct', controller.signal)).resolves.toBe('cancelled');
    expect(FakeContext.all).toHaveLength(0);
  });

  it('fails at once without Web Audio', async () => {
    const fx = await load(undefined);
    await expect(fx.playEffect('correct')).resolves.toBe('failed');
  });

  it('fails when the context cannot be created', async () => {
    const fx = await load(
      class {
        constructor() {
          throw new Error('no audio device');
        }
      },
    );
    await expect(fx.playEffect('correct')).resolves.toBe('failed');
  });
});
