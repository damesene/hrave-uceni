import { afterEach, describe, expect, it, vi } from 'vitest';
import { runSteps, sequence } from './lifecycle.js';
import { after, delay } from './utils.js';

afterEach(() => vi.useRealTimers());

describe('delay', () => {
  it('resolves done after the time', async () => {
    vi.useFakeTimers();
    const result = delay(500);
    vi.advanceTimersByTime(500);
    await expect(result).resolves.toBe('done');
  });

  it('resolves cancelled at once when the signal aborts', async () => {
    vi.useFakeTimers();
    const controller = new AbortController();
    const result = delay(500, controller.signal);
    controller.abort();
    await expect(result).resolves.toBe('cancelled');
    expect(vi.getTimerCount()).toBe(0);
  });

  it('resolves cancelled with an already aborted signal', async () => {
    await expect(delay(500, AbortSignal.abort())).resolves.toBe('cancelled');
  });
});

describe('after', () => {
  it('runs the callback unless the signal aborts first', async () => {
    vi.useFakeTimers();
    const controller = new AbortController();
    const ran: string[] = [];
    after(100, () => ran.push('kept'), new AbortController().signal);
    after(100, () => ran.push('aborted'), controller.signal);
    controller.abort();
    await vi.advanceTimersByTimeAsync(100);
    expect(ran).toEqual(['kept']);
  });
});

describe('sequence', () => {
  it('aborts the previous sequence when a new one starts', () => {
    const s = sequence(new AbortController().signal);
    const first = s.start();
    const second = s.start();
    expect(first.aborted).toBe(true);
    expect(second.aborted).toBe(false);
    s.stop();
    expect(second.aborted).toBe(true);
  });

  it('aborts with its parent (the component is destroyed)', () => {
    const parent = new AbortController();
    const s = sequence(parent.signal);
    const signal = s.start();
    parent.abort();
    expect(signal.aborted).toBe(true);
    expect(s.start().aborted).toBe(true);
  });
});

describe('runSteps', () => {
  it('runs every step and reports completion, whatever the steps return', async () => {
    const ran: number[] = [];
    const steps = [1, 2, 3].map((n) => async () => {
      ran.push(n);
      return 'cancelled';
    });
    await expect(runSteps(new AbortController().signal, steps)).resolves.toBe(true);
    expect(ran).toEqual([1, 2, 3]);
  });

  it('stops once the signal aborts, also during the last step', async () => {
    const controller = new AbortController();
    const ran: number[] = [];
    const steps = [
      async () => ran.push(1),
      async () => {
        ran.push(2);
        controller.abort();
      },
      async () => ran.push(3),
    ];
    await expect(runSteps(controller.signal, steps)).resolves.toBe(false);
    expect(ran).toEqual([1, 2]);

    const last = new AbortController();
    await expect(runSteps(last.signal, [async () => last.abort()])).resolves.toBe(false);
  });
});
