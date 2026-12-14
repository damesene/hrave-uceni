import { describe, expect, it } from 'vitest';
import { EFFECTS } from '../audio/effects.js';
import { TRICK_SHOUTS } from '../icons/glyphs.js';
import { OWL_ANIMATIONS } from '../owl/owl.js';
import { ITEMS } from './catalogue.js';
import { emptyNest } from './state.js';
import { activeTricks, arrivalTrick, isTrick, TRICK_MS, TRICKS } from './tricks.js';

describe('trick shows', () => {
  const sold = ITEMS.flatMap((i) => (i.category === 'tricks' ? [i.trick] : []));

  it('gives every trick in the shop a show of 1.5 to 2 s', () => {
    expect(Object.keys(TRICKS).sort()).toEqual([...sold].sort());
    expect(TRICK_MS).toBeGreaterThanOrEqual(1500);
    expect(TRICK_MS).toBeLessThanOrEqual(2000);
  });

  it('each its own sound, particles shared by at most two, a shout drawn as a path', () => {
    const shows = Object.values(TRICKS);
    expect(new Set(shows.map((s) => s.effect)).size).toBe(shows.length);
    for (const show of shows) {
      expect(EFFECTS[show.effect]).toBeDefined();
      expect(TRICK_SHOUTS[show.shout].d).toMatch(/^M/);
      expect(show.words).toMatch(/!$/);
      for (const a of show.pose.animations ?? []) expect(OWL_ANIMATIONS).toContain(a);
    }
    expect(new Set(shows.map((s) => s.particle)).size).toBeGreaterThanOrEqual(4);
  });

  it('knows a trick by name', () => {
    expect(isTrick('spin')).toBe(true);
    expect(isTrick('eat')).toBe(false);
    expect(isTrick(null)).toBe(false);
  });

  it('in the world, each arrival at the tree shows the next active trick, the starter wave too', () => {
    expect(activeTricks(emptyNest().tricks)).toEqual(['wave']);
    expect(activeTricks(['trick-wink', 'bow', 'nonsense', 'trick-spin'])).toEqual(['wink', 'spin']);
    const active = activeTricks(['trick-wave', 'trick-wink', 'trick-spin']);
    expect([0, 1, 2, 3, 4].map((n) => arrivalTrick(active, n))).toEqual([
      'wave',
      'wink',
      'spin',
      'wave',
      'wink',
    ]);
    expect(arrivalTrick(['wave'], 7)).toBe('wave');
    expect(arrivalTrick([], 0)).toBeNull();
  });
});
