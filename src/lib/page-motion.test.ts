import { describe, expect, it } from 'vitest';
import { PAGE_ENTER_MS, pageEnter, SKELETON_DELAY_MS } from './page-motion.svelte.js';

describe('page change', () => {
  it('lifts the new content 8 px in about 200 ms, without a fade (glass keeps its blur)', () => {
    const { keyframes, options } = pageEnter(false);
    expect(options.duration).toBe(PAGE_ENTER_MS);
    expect(PAGE_ENTER_MS).toBeLessThanOrEqual(220);
    expect(keyframes[0]).toEqual({ transform: 'translateY(8px)' });
    expect(keyframes.at(-1)).toEqual({ transform: 'none' });
    // Opacity, filter or mask on an ancestor would stop every glass card blurring.
    for (const frame of keyframes) expect(Object.keys(frame)).toEqual(['transform']);
  });

  it('does not move with reduced motion', () => {
    expect(pageEnter(true).options.duration).toBe(0);
  });

  it('shows the skeleton only for a load that takes a while', () => {
    expect(SKELETON_DELAY_MS).toBe(150);
  });
});
