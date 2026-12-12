import { sequence } from '#lib/lifecycle.js';

/**
 * One step of a reading: speech or a pause on the reading's signal. A step
 * that resolves `cancelled` ends the reading (a newer one took over).
 */
export type ReadStep = (signal: AbortSignal) => Promise<unknown>;

export interface ReadOptions {
  /** Start again even when this key is being read (a game reading a card itself). */
  restart?: boolean;
}

/**
 * Click-to-speak for the cards of a component, the one flow every game uses:
 * reading a card that is being read does nothing, reading another card stops
 * the older reading, a step resolving `cancelled` ends it, and the key is
 * cleared when the reading ends by itself. Leaving the component (`parent`
 * aborts) stops it. `current` and `isReading()` are reactive, for
 * `class:speaking={reader.isReading(key)}`. Call during init.
 */
export function reader<K>(parent: AbortSignal) {
  const readings = sequence(parent);
  let current = $state<K | null>(null);

  return {
    /** The key being read, or `null`. */
    get current(): K | null {
      return current;
    },
    isReading(key: K): boolean {
      return current === key;
    },
    /**
     * Reads `key` with `steps`, in order. Resolves whether the reading ran to
     * its end; `false` at once when `key` is being read already.
     */
    async read(key: K, steps: readonly ReadStep[], options: ReadOptions = {}): Promise<boolean> {
      if (current === key && !options.restart) return false;
      const signal = readings.start();
      // The component is gone: nothing to read, and no key left behind.
      if (signal.aborted) return false;
      current = key;
      let finished = true;
      for (const step of steps) {
        if (signal.aborted || (await step(signal)) === 'cancelled') {
          finished = false;
          break;
        }
      }
      if (signal.aborted) return false;
      current = null;
      return finished;
    },
    /** Stops the reading (an answer, a new round); nothing is being read after it. */
    stop(): void {
      readings.stop();
      current = null;
    },
  };
}

export type Reader<K> = ReturnType<typeof reader<K>>;
