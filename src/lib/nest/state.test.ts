import { describe, expect, it } from 'vitest';
import { getItem } from './catalogue.js';
import {
  activateTrick,
  buy,
  canBuy,
  deactivateTrick,
  emptyNest,
  inUse,
  normalizeNest,
  place,
  takeOff,
  use,
  wear,
} from './state.js';

const T = Date.UTC(2026, 11, 13, 12);
const STATS = { knownWords: 0, knownFacts: 0, games: 0, stickers: 0 };
const RICH = 10_000;

function owning(...ids: string[]) {
  let state = emptyNest();
  for (const id of ids) {
    const r = buy(state, id, RICH, { knownWords: 99, knownFacts: 99, games: 99, stickers: 99 }, T);
    if (!r.ok) throw new Error(`${id}: ${r.reason}`);
    state = r.state;
  }
  return state;
}

describe('nest state', () => {
  it('starts with the plain nest, the wave and "Ahoj!" on', () => {
    const state = emptyNest();
    expect(state.version).toBe(1);
    expect(state.owned.sort()).toEqual(['bubble-ahoj', 'home-nest', 'trick-wave']);
    expect(state.placed.home).toBe('home-nest');
    expect(state.worn.bubble).toBe('bubble-ahoj');
    expect(state.worn.head).toBeNull();
  });

  it('buys for the fixed price, once', () => {
    const r = buy(emptyNest(), 'bow', 20, STATS, T);
    expect(r).toMatchObject({ ok: true, balance: 15 });
    if (!r.ok) return;
    expect(r.state.owned).toContain('bow');
    // Not put on by buying: the page decides.
    expect(r.state.worn.neck).toBeNull();
    expect(buy(r.state, 'bow', 20, STATS, T)).toEqual({ ok: false, reason: 'owned' });
  });

  it('says how many acorns are missing', () => {
    expect(canBuy(emptyNest(), getItem('beanie'), 5, STATS)).toEqual({
      ok: false,
      reason: 'short',
      missing: 3,
    });
    expect(buy(emptyNest(), 'beanie', 5, STATS, T)).toMatchObject({ ok: false, reason: 'short' });
  });

  it('refuses a locked item until it unlocks', () => {
    expect(canBuy(emptyNest(), getItem('wizard-hat'), RICH, STATS)).toEqual({
      ok: false,
      reason: 'locked',
    });
    expect(canBuy(emptyNest(), getItem('wizard-hat'), RICH, { ...STATS, knownWords: 30 })).toEqual({
      ok: true,
    });
  });

  it('sells homes in order', () => {
    const ALL = { ...STATS, stickers: 99 };
    expect(canBuy(emptyNest(), getItem('home-hollow'), RICH, ALL)).toEqual({
      ok: false,
      reason: 'needs',
      item: 'home-cosy',
    });
    expect(canBuy(owning('home-cosy'), getItem('home-hollow'), RICH, ALL)).toEqual({ ok: true });
  });

  it('refuses unknown items', () => {
    expect(buy(emptyNest(), 'unicorn', RICH, STATS, T)).toEqual({ ok: false, reason: 'unknown' });
    expect(wear(emptyNest(), 'unicorn')).toEqual({ ok: false, reason: 'unknown' });
  });

  it('feeds instead of owning food, and sells it again', () => {
    const r = buy(emptyNest(), 'food-apple', 10, STATS, T);
    expect(r).toMatchObject({ ok: true, balance: 9 });
    if (!r.ok) return;
    expect(r.state.owned).not.toContain('food-apple');
    expect(r.state.meals).toEqual({ lastFedAt: T, lastMeal: 'snack', fed: { 'food-apple': 1 } });
    expect(canBuy(r.state, getItem('food-apple'), 8, STATS)).toEqual({ ok: true });
  });

  it('wears only what is owned, one per slot', () => {
    expect(wear(emptyNest(), 'beanie')).toEqual({ ok: false, reason: 'not-owned' });
    const state = owning('beanie', 'crown', 'scarf');
    const a = wear(state, 'beanie');
    expect(a.ok && a.state.worn.head).toBe('beanie');
    const b = a.ok ? wear(a.state, 'crown') : a;
    expect(b.ok && b.state.worn.head).toBe('crown');
    const c = b.ok ? wear(b.state, 'scarf') : b;
    expect(c.ok && c.state.worn).toMatchObject({ head: 'crown', neck: 'scarf' });
    // The original is untouched.
    expect(state.worn.head).toBeNull();
  });

  it('places scene items, not wearables, and wears wearables, not scene items', () => {
    const state = owning('lantern', 'bow', 'mouse');
    expect(wear(state, 'lantern')).toEqual({ ok: false, reason: 'wrong-kind' });
    expect(place(state, 'bow')).toEqual({ ok: false, reason: 'wrong-kind' });
    expect(place(state, 'trick-wave')).toEqual({ ok: false, reason: 'wrong-kind' });
    const r = place(state, 'lantern');
    expect(r.ok && r.state.placed['hang-left']).toBe('lantern');
    const u = use(state, 'mouse');
    expect(u.ok && u.state.placed.friend).toBe('mouse');
    const w = use(state, 'bow');
    expect(w.ok && w.state.worn.neck).toBe('bow');
  });

  it('two items of one spot replace each other', () => {
    const state = owning('swing', 'hammock');
    const a = place(state, 'swing');
    const b = a.ok ? place(a.state, 'hammock') : a;
    expect(b.ok && b.state.placed['hang-right']).toBe('hammock');
    expect(b.ok && inUse(b.state, 'swing')).toBe(false);
  });

  it('takes off for free and keeps it owned; the home stays', () => {
    const on = wear(owning('beanie'), 'beanie');
    if (!on.ok) throw new Error();
    const off = takeOff(on.state, 'beanie');
    expect(off.ok && off.state.worn.head).toBeNull();
    expect(off.ok && off.state.owned).toContain('beanie');
    expect(takeOff(on.state, 'home-nest')).toEqual({ ok: false, reason: 'needed' });
    // Taking off what is not on changes nothing.
    const other = takeOff(owning('crown', 'beanie'), 'crown');
    expect(other.ok && other.state.worn.head).toBeNull();
    const bubble = takeOff(emptyNest(), 'bubble-ahoj');
    expect(bubble.ok && bubble.state.worn.bubble).toBeNull();
  });

  it('moves between owned homes', () => {
    const r = place(owning('home-cosy'), 'home-cosy');
    expect(r.ok && r.state.placed.home).toBe('home-cosy');
    const back = r.ok ? place(r.state, 'home-nest') : r;
    expect(back.ok && back.state.placed.home).toBe('home-nest');
  });

  it('normalizes stored states', () => {
    expect(normalizeNest(null)).toEqual(emptyNest());
    expect(normalizeNest({ version: 2 })).toEqual(emptyNest());
    const state = normalizeNest({
      version: 1,
      owned: ['beanie', 'unicorn', 'beanie', 'food-apple', 5],
      worn: { head: 'beanie', eyes: 'glasses', neck: 'lantern', bubble: null },
      placed: { home: null, sky: 'sky-stars' },
      meals: { lastFedAt: T, lastMeal: 'feast', fed: { 'food-pie': 2, bow: 1, 'food-apple': -1 } },
    });
    expect(state.owned).toEqual(['home-nest', 'trick-wave', 'bubble-ahoj', 'beanie']);
    expect(state.worn).toMatchObject({ head: 'beanie', eyes: null, neck: null, bubble: null });
    expect(state.placed.home).toBe('home-nest');
    expect(state.placed.sky).toBeNull();
    expect(state.meals).toEqual({ lastFedAt: T, lastMeal: 'feast', fed: { 'food-pie': 2 } });
  });

  it('round-trips through JSON', () => {
    const on = use(owning('crown', 'rug', 'sky-snow'), 'rug');
    if (!on.ok) throw new Error();
    expect(normalizeNest(JSON.parse(JSON.stringify(on.state)))).toEqual(on.state);
  });

  it('starts with the wave as the one active trick', () => {
    expect(emptyNest().tricks).toEqual(['trick-wave']);
    expect(inUse(emptyNest(), 'trick-wave')).toBe(true);
  });

  it('activates owned tricks up to three, then only in place of one', () => {
    let state = owning('trick-wink', 'trick-hoot', 'trick-spin');
    for (const id of ['trick-wink', 'trick-hoot']) {
      const r = use(state, id);
      if (!r.ok) throw new Error(r.reason);
      state = r.state;
    }
    expect(state.tricks).toEqual(['trick-wave', 'trick-wink', 'trick-hoot']);
    expect(use(state, 'trick-spin')).toEqual({ ok: false, reason: 'full' });
    expect(activateTrick(state, 'trick-spin', 'trick-dance')).toEqual({
      ok: false,
      reason: 'unknown',
    });
    const swapped = activateTrick(state, 'trick-spin', 'trick-wink');
    if (!swapped.ok) throw new Error();
    expect(swapped.state.tricks).toEqual(['trick-wave', 'trick-spin', 'trick-hoot']);
    expect(swapped.state.owned).toContain('trick-wink');
    expect(activateTrick(state, 'trick-dance')).toEqual({ ok: false, reason: 'not-owned' });
    expect(activateTrick(state, 'bubble-ahoj')).toEqual({ ok: false, reason: 'wrong-kind' });
  });

  it('puts a trick aside for free, never the last one', () => {
    const r = use(owning('trick-wink'), 'trick-wink');
    if (!r.ok) throw new Error();
    const aside = deactivateTrick(r.state, 'trick-wave');
    if (!aside.ok) throw new Error();
    expect(aside.state.tricks).toEqual(['trick-wink']);
    expect(aside.state.owned).toContain('trick-wave');
    expect(deactivateTrick(aside.state, 'trick-wink')).toEqual({ ok: false, reason: 'needed' });
  });

  it('normalizes the active tricks: owned, once each, at most three', () => {
    const owned = ['trick-wink', 'trick-dance', 'trick-hoot', 'trick-spin'];
    const raw = (tricks?: unknown) => ({ version: 1, owned, tricks });
    expect(
      normalizeNest(
        raw([
          'trick-spin',
          'trick-spin',
          'bow',
          'trick-unknown',
          'trick-hoot',
          'trick-wink',
          'trick-dance',
        ]),
      ).tricks,
    ).toEqual(['trick-spin', 'trick-hoot', 'trick-wink']);
    // A nest from before active tricks: the owned ones in catalogue order, up to three.
    expect(normalizeNest(raw()).tricks).toEqual(['trick-wave', 'trick-wink', 'trick-dance']);
    expect(normalizeNest(raw([])).tricks).toEqual(['trick-wave', 'trick-wink', 'trick-dance']);
    expect(normalizeNest(raw(['trick-hoot'])).tricks).toEqual(['trick-hoot']);
    // The rainbow is a spell only: a stored rainbow sky is gone without a trace.
    const old = normalizeNest({
      version: 1,
      owned: ['sky-rainbow'],
      placed: { sky: 'sky-rainbow' },
    });
    expect(old.owned).not.toContain('sky-rainbow');
    expect(old.placed.sky).toBeNull();
  });

  it('keeps one spell at most: the latest day, the last written of it', () => {
    const spells = (raw: Record<string, string>) =>
      normalizeNest({ ...emptyNest(), spells: raw }).spells;
    expect(spells({ fireworks: '2026-12-13', bubbles: '2026-12-13' })).toEqual({
      bubbles: '2026-12-13',
    });
    expect(spells({ rainbow: '2026-12-14', confetti: '2026-12-13' })).toEqual({
      rainbow: '2026-12-14',
    });
    expect(spells({ thunder: '2026-12-14' })).toEqual({});
  });
});
