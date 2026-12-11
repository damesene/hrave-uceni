// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { formatTimer, timer, TIMER_MAX_SECONDS } from './timer.svelte.js';

describe('formatTimer', () => {
  it('shows minutes and seconds', () => {
    expect(formatTimer(0)).toBe('00:00');
    expect(formatTimer(65)).toBe('01:05');
    expect(formatTimer(TIMER_MAX_SECONDS)).toBe('99:59');
  });

  it('never goes past 99:59', () => {
    expect(formatTimer(TIMER_MAX_SECONDS + 40)).toBe('99:59');
  });
});

describe('timer', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    timer.hide();
    vi.useRealTimers();
  });

  it('counts seconds once started and shows itself', () => {
    timer.start();
    expect(timer.visible).toBe(true);
    vi.advanceTimersByTime(3000);
    expect(timer.seconds).toBe(3);
  });

  it('freezes on stop and stays visible', () => {
    timer.start();
    vi.advanceTimersByTime(2000);
    timer.stop();
    vi.advanceTimersByTime(5000);
    expect(timer.seconds).toBe(2);
    expect(timer.visible).toBe(true);
  });

  it('stops counting at 99:59', () => {
    timer.start();
    vi.advanceTimersByTime((TIMER_MAX_SECONDS + 100) * 1000);
    expect(timer.seconds).toBe(TIMER_MAX_SECONDS);
  });

  it('restarts from zero and hides with a reset', () => {
    timer.start();
    vi.advanceTimersByTime(4000);
    timer.start();
    expect(timer.seconds).toBe(0);
    vi.advanceTimersByTime(1000);
    expect(timer.seconds).toBe(1);
    timer.hide();
    expect(timer.visible).toBe(false);
    expect(timer.seconds).toBe(0);
    vi.advanceTimersByTime(3000);
    expect(timer.seconds).toBe(0);
  });
});
