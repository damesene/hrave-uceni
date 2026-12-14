import { describe, expect, it } from 'vitest';
import { PRODUCE } from '../garden/seeds.js';
import {
  FULL_HOURS,
  feed,
  fullness,
  OWL_MEALS,
  owlEats,
  PECKISH_AFTER_HOURS,
  THANKS,
} from './food.js';
import { emptyNest } from './state.js';

const HOUR = 3_600_000;
const T = Date.UTC(2026, 11, 13, 12);
const berries = 'strawberry';
const pie = 'honey';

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
    expect(twice.meals.fed).toEqual({ strawberry: 2 });
    expect(twice.meals.lastFedAt).toBe(T + HOUR);
    expect(once.meals.fed).toEqual({ strawberry: 1 });
    expect(THANKS).toBe('Mňam, děkuju!');
  });

  it('ignores what she does not eat (hay, leaves, anything else)', () => {
    const state = emptyNest();
    for (const not of ['hay', 'leaves', 'bow', 'food-pie']) expect(feed(state, not, T)).toBe(state);
  });

  it('eats produce of the garden only, every meal a size (owner, 2026-12-14: food is grown)', () => {
    for (const p of Object.keys(OWL_MEALS)) expect(Object.hasOwn(PRODUCE, p), p).toBe(true);
    expect(owlEats('apple')).toBe(true);
    expect(owlEats('hay')).toBe(false);
  });
});
