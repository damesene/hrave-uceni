// @vitest-environment jsdom
import { flushSync } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTO_THEME_INTERVAL_MS, theme, timeOfDayAt } from './theme.svelte.js';

const at = (hours: number, minutes = 0) => new Date(2026, 0, 1, hours, minutes);

describe('timeOfDayAt', () => {
  it.each([
    [4, 'night'],
    [5, 'morning'],
    [11, 'morning'],
    [12, 'afternoon'],
    [16, 'afternoon'],
    [17, 'evening'],
    [18, 'evening'],
    [19, 'night'],
    [23, 'night'],
  ] as const)('%i:00 is %s', (hour, expected) => {
    expect(timeOfDayAt(at(hour))).toBe(expected);
  });
});

describe('theme', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    theme.preference = 'auto';
    vi.useRealTimers();
  });

  it('follows the preference when one is chosen', () => {
    theme.preference = 'night';
    vi.setSystemTime(at(9));
    expect(theme.timeOfDay).toBe('night');
  });

  it('re-evaluates auto while the page stays open', () => {
    vi.setSystemTime(at(11, 59));
    theme.preference = 'auto';
    const seen: string[] = [];
    const cleanup = $effect.root(() => {
      $effect(() => {
        seen.push(theme.timeOfDay);
      });
    });
    flushSync();
    vi.advanceTimersByTime(AUTO_THEME_INTERVAL_MS);
    flushSync();
    cleanup();
    expect(seen).toEqual(['morning', 'afternoon']);
  });
});
