import { describe, expect, it } from 'vitest';
import { EFFECTS } from '../audio/effects.js';
import { seededRandom } from '../motif-words.js';
import { TRICK_SHOUTS } from '../icons/glyphs.js';
import { OWL_ANIMATIONS } from '../owl/owl.js';
import { ITEMS } from './catalogue.js';
import { emptyNest } from './state.js';
import {
  activeTricks,
  ARRIVAL_TRICK_GAP_MS,
  arrivalTrick,
  isTrick,
  TRICK_MS,
  TRICKS,
  trickDue,
} from './tricks.js';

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

  it('in the world, each arrival at the tree shows an active trick at random, never the last one again', () => {
    expect(activeTricks(emptyNest().tricks)).toEqual(['wave']);
    expect(activeTricks(['trick-wink', 'bow', 'nonsense', 'trick-spin'])).toEqual(['wink', 'spin']);
    const active = activeTricks(['trick-wave', 'trick-wink', 'trick-spin']);
    expect(arrivalTrick(active, null, () => 0)).toBe('wave');
    expect(arrivalTrick(active, null, () => 0.99)).toBe('spin');
    expect(arrivalTrick(active, 'wave', () => 0)).toBe('wink');
    // Every one comes up, and never twice in a row.
    const rng = seededRandom('tricks');
    let last: ReturnType<typeof arrivalTrick> = null;
    const seen = new Set<string>();
    for (let i = 0; i < 60; i++) {
      const t = arrivalTrick(active, last, rng);
      expect(t).not.toBe(last);
      seen.add(t!);
      last = t;
    }
    expect([...seen].sort()).toEqual(['spin', 'wave', 'wink']);
    // The starter wave alone repeats; none active, none.
    expect(arrivalTrick(['wave'], 'wave', () => 0.5)).toBe('wave');
    expect(arrivalTrick([], null, () => 0)).toBeNull();
  });

  it('a trick in the world at most once a minute', () => {
    expect(ARRIVAL_TRICK_GAP_MS).toBe(60_000);
    expect(trickDue(null, 5)).toBe(true);
    expect(trickDue(1000, 1000 + 59_999)).toBe(false);
    expect(trickDue(1000, 1000 + 60_000)).toBe(true);
  });
});
