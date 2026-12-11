import { afterEach, describe, expect, it, vi } from 'vitest';
import { seededRandom } from '../../tests/helpers/random.js';
import { delay, shuffle } from './utils.js';

describe('shuffle', () => {
  it('returns a permutation and leaves the input untouched', () => {
    vi.spyOn(Math, 'random').mockImplementation(seededRandom(42));
    const input = [1, 2, 3, 4, 5, 6, 7, 8];
    const copy = [...input];
    const result = shuffle(input);
    expect(input).toEqual(copy);
    expect(result).not.toBe(input);
    expect([...result].sort((a, b) => a - b)).toEqual(copy);
  });

  it('moves every item to every position across seeds', () => {
    const size = 5;
    const input = Array.from({ length: size }, (_, i) => i);
    const seen = input.map(() => new Set<number>());
    for (let seed = 1; seed <= 300; seed++) {
      vi.spyOn(Math, 'random').mockImplementation(seededRandom(seed));
      shuffle(input).forEach((item, position) => seen[item].add(position));
    }
    for (const positions of seen) expect(positions.size).toBe(size);
  });

  it('handles empty and single-item arrays', () => {
    expect(shuffle([])).toEqual([]);
    expect(shuffle(['a'])).toEqual(['a']);
  });
});

describe('delay', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('resolves after the given time', async () => {
    vi.useFakeTimers();
    let done = false;
    const promise = delay(500).then(() => (done = true));
    await vi.advanceTimersByTimeAsync(499);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await promise;
    expect(done).toBe(true);
  });
});
