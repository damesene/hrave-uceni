// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { reader, type ReadStep } from './reader.svelte.js';

/**
 * Fake speech: each call waits until `finish()` or its signal aborts, and
 * resolves `done` or `cancelled` like `speakWord`.
 */
function fakeSpeech() {
  const said: string[] = [];
  let finishers: (() => void)[] = [];
  const say =
    (text: string): ReadStep =>
    (signal) =>
      new Promise((resolve) => {
        said.push(text);
        if (signal.aborted) return resolve('cancelled');
        signal.addEventListener('abort', () => resolve('cancelled'), { once: true });
        finishers.push(() => resolve('done'));
      });
  return {
    said,
    say,
    /** Ends every phrase speaking now. */
    async finish() {
      const now = finishers;
      finishers = [];
      now.forEach((f) => f());
      await Promise.resolve();
      await Promise.resolve();
    },
  };
}

describe('reader', () => {
  it('reads the steps in order and clears the key at the end', async () => {
    const speech = fakeSpeech();
    const r = reader<string>(new AbortController().signal);
    const done = r.read('a', [speech.say('cat'), speech.say('kočka')]);
    expect(r.current).toBe('a');
    expect(r.isReading('a')).toBe(true);
    await speech.finish();
    expect(speech.said).toEqual(['cat', 'kočka']);
    expect(r.isReading('a')).toBe(true);
    await speech.finish();
    await expect(done).resolves.toBe(true);
    expect(r.current).toBe(null);
  });

  it('ignores the card being read', async () => {
    const speech = fakeSpeech();
    const r = reader<string>(new AbortController().signal);
    void r.read('a', [speech.say('cat')]);
    await expect(r.read('a', [speech.say('cat')])).resolves.toBe(false);
    expect(speech.said).toEqual(['cat']);
    expect(r.current).toBe('a');
  });

  it('starts the same card again only when told to restart', async () => {
    const speech = fakeSpeech();
    const r = reader<string>(new AbortController().signal);
    const first = r.read('a', [speech.say('cat')]);
    const second = r.read('a', [speech.say('cat')], { restart: true });
    await expect(first).resolves.toBe(false);
    expect(speech.said).toEqual(['cat', 'cat']);
    await speech.finish();
    await expect(second).resolves.toBe(true);
  });

  it('lets another card interrupt, which keeps its key', async () => {
    const speech = fakeSpeech();
    const r = reader<string>(new AbortController().signal);
    const first = r.read('a', [speech.say('cat'), speech.say('kočka')]);
    const second = r.read('b', [speech.say('dog')]);
    await expect(first).resolves.toBe(false);
    expect(r.current).toBe('b');
    expect(speech.said).toEqual(['cat', 'dog']);
    await speech.finish();
    await expect(second).resolves.toBe(true);
    expect(r.current).toBe(null);
  });

  it('ends the reading on a cancelled step and clears the key', async () => {
    const r = reader<string>(new AbortController().signal);
    const steps: string[] = [];
    const done = r.read('a', [
      async () => (steps.push('one'), 'cancelled'),
      async () => (steps.push('two'), 'done'),
    ]);
    await expect(done).resolves.toBe(false);
    expect(steps).toEqual(['one']);
    expect(r.current).toBe(null);
  });

  it('goes on after a failed step', async () => {
    const r = reader<string>(new AbortController().signal);
    const steps: string[] = [];
    await r.read('a', [async () => (steps.push('one'), 'failed'), async () => steps.push('two')]);
    expect(steps).toEqual(['one', 'two']);
  });

  it('stop() ends the reading and clears the key', async () => {
    const speech = fakeSpeech();
    const r = reader<string>(new AbortController().signal);
    const done = r.read('a', [speech.say('cat'), speech.say('kočka')]);
    r.stop();
    expect(r.current).toBe(null);
    await expect(done).resolves.toBe(false);
    expect(speech.said).toEqual(['cat']);
  });

  it('stops when the component is destroyed', async () => {
    const speech = fakeSpeech();
    const destroyed = new AbortController();
    const r = reader<string>(destroyed.signal);
    const done = r.read('a', [speech.say('cat'), speech.say('kočka')]);
    destroyed.abort();
    await expect(done).resolves.toBe(false);
    expect(speech.said).toEqual(['cat']);
    await expect(r.read('b', [speech.say('dog')])).resolves.toBe(false);
    expect(r.current).not.toBe('b');
    expect(speech.said).toEqual(['cat']);
  });
});
