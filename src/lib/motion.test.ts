import { describe, expect, it } from 'vitest';
import { motion } from './motion.js';

describe('motion', () => {
  it('keeps the parameters when motion is not reduced', () => {
    const params = { x: 30, duration: 280, delay: 50 };
    expect(motion(params, false)).toBe(params);
  });

  it('makes the transition instant when motion is reduced', () => {
    const params = { x: 30, duration: 280, delay: 50 };
    expect(motion(params, true)).toEqual({ x: 30, duration: 0, delay: 0 });
    expect(params).toEqual({ x: 30, duration: 280, delay: 50 });
  });

  it('sets a duration where none was given', () => {
    expect(motion<{ y: number; duration?: number }>({ y: -20 }, true)).toEqual({
      y: -20,
      duration: 0,
      delay: 0,
    });
  });

  it('follows the system setting by default', () => {
    // No matchMedia in Node: motion is not reduced.
    expect(motion({ duration: 200 })).toEqual({ duration: 200 });
  });
});
