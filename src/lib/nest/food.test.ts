import { describe, expect, it } from 'vitest';
import { getItem } from './catalogue.js';
import { FULL_HOURS, feed, fullness, PECKISH_AFTER_HOURS, THANKS } from './food.js';
import { emptyNest } from './state.js';

const HOUR = 3_600_000;
const T = Date.UTC(2026, 11, 13, 12);
const berries = getItem('food-berries')!;
const pie = getItem('food-pie')!;

describe('feeding the owl', () => {
  it('a new owl is content, never hungry', () => {
    expect(fullness(emptyNest(), T)).toBe('content');
  });

  it('full after eating, content later, a little hungry after 3 days', () => {
    const fed = feed(emptyNest(), berries, T);
    expect(fullness(fed, T)).toBe('full');
    expect(fullness(fed, T + FULL_HOURS.snack * HOUR - 1)).toBe('full');
    expect(fullness(fed, T + FULL_HOURS.snack * HOUR)).toBe('content');
    expect(PECKISH_AFTER_HOURS).toBe(72);
    expect(fullness(fed, T + 72 * HOUR - 1)).toBe('content');
    expect(fullness(fed, T + 72 * HOUR)).toBe('peckish');
  });

  it('a bigger meal keeps her full longer', () => {
    expect(fullness(feed(emptyNest(), pie, T), T + 20 * HOUR)).toBe('full');
    expect(fullness(feed(emptyNest(), berries, T), T + 20 * HOUR)).toBe('content');
  });

  it('never gets worse than a little hungry, even after months', () => {
    const fed = feed(emptyNest(), berries, T);
    expect(fullness(fed, T + 200 * 24 * HOUR)).toBe('peckish');
    expect(fullness(fed, Number.MAX_SAFE_INTEGER)).toBe('peckish');
  });

  it('a clock going back never makes her hungry', () => {
    const fed = feed(emptyNest(), berries, T);
    expect(fullness(fed, T - HOUR)).toBe('full');
    expect(fullness(fed, T - 30 * 24 * HOUR)).toBe('content');
    expect(fullness(fed, 0)).toBe('content');
  });

  it('a full owl can still eat: a treat, she stays full', () => {
    const once = feed(emptyNest(), berries, T);
    const twice = feed(once, berries, T + HOUR);
    expect(fullness(twice, T + HOUR)).toBe('full');
    expect(twice.meals.fed).toEqual({ 'food-berries': 2 });
    expect(twice.meals.lastFedAt).toBe(T + HOUR);
    expect(once.meals.fed).toEqual({ 'food-berries': 1 });
    expect(THANKS).toBe('Mňam, děkuju!');
  });

  it('ignores what is not food', () => {
    const state = emptyNest();
    expect(feed(state, getItem('bow')!, T)).toBe(state);
  });
});
