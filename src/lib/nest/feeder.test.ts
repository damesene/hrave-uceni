import { describe, expect, it } from 'vitest';
import { FEEDER_TERMS } from '../economy/numbers.js';
import { nestAlbumPages } from './album.js';
import { emptyWishes } from './wishes.js';
import {
  canFill,
  emptyFeeder,
  FEEDER_FOODS,
  fill,
  normalizeFeeder,
  visit,
  visitorToday,
  VISITORS,
} from './feeder.js';

describe('feeder', () => {
  it('every food brings its own visitor, and each visitor has one food', () => {
    expect(new Set(FEEDER_FOODS.map((f) => f.visitor)).size).toBe(FEEDER_FOODS.length);
    expect(new Set(FEEDER_FOODS.map((f) => f.visitor))).toEqual(new Set(Object.keys(VISITORS)));
    expect(FEEDER_FOODS.filter((f) => f.unlock.kind !== 'none').length).toBeGreaterThanOrEqual(2);
    for (const f of FEEDER_FOODS) expect(f.price).toBeGreaterThanOrEqual(1);
    expect(Object.keys(FEEDER_TERMS).sort()).toEqual(FEEDER_FOODS.map((f) => f.id).sort());
  });

  it('every visitor has an album sticker on "Návštěvy"', () => {
    const [visits] = nestAlbumPages(emptyFeeder(), emptyWishes(), []);
    expect(visits.stickers.map((s) => s.id)).toEqual(
      Object.keys(VISITORS).map((id) => `visit:${id}`),
    );
  });

  it('the visitor comes with the next game, decided by the food, and stays that local day', () => {
    let s = fill(emptyFeeder(), 'apple');
    expect(s.food).toBe('apple');
    s = visit(s, '2026-12-13');
    expect(s).toMatchObject({ food: null, visitor: { id: 'hedgehog', day: '2026-12-13' } });
    expect(visitorToday(s, '2026-12-13')).toBe('hedgehog');
    expect(visitorToday(s, '2026-12-14')).toBeNull();
    // A clock that went back a day does not show it either (and keeps the sticker).
    expect(visitorToday(s, '2026-12-12')).toBeNull();
    expect(s.visited).toEqual(['hedgehog']);
  });

  it('is the same every time: the same food gives the same visitor', () => {
    const run = () => visit(fill(emptyFeeder(), 'acorns'), '2026-12-13').visitor;
    expect(run()).toEqual(run());
    expect(run()).toEqual({ id: 'squirrel', day: '2026-12-13' });
  });

  it('a second visit of a species is no new sticker; no food, no visitor', () => {
    let s = visit(fill(emptyFeeder(), 'seeds'), '2026-12-13');
    s = visit(fill(s, 'seeds'), '2026-12-14');
    expect(s.visited).toEqual(['sparrow']);
    expect(s.visitor).toEqual({ id: 'sparrow', day: '2026-12-14' });
    expect(visit(s, '2026-12-15')).toBe(s);
  });

  it('food goes in only when the feeder is empty', () => {
    const s = fill(emptyFeeder(), 'apple');
    expect(canFill(s)).toBe(false);
    expect(fill(s, 'seeds')).toBe(s);
    expect(fill(emptyFeeder(), 'cake')).toEqual(emptyFeeder());
  });

  it('storage: reads back what it wrote, anything broken as empty', () => {
    const s = visit(fill(emptyFeeder(), 'hay'), '2026-12-13');
    expect(normalizeFeeder(JSON.parse(JSON.stringify(s)))).toEqual(s);
    expect(normalizeFeeder(null)).toEqual(emptyFeeder());
    expect(
      normalizeFeeder({
        version: 1,
        food: 'cake',
        visitor: { id: 'jay', day: '2026-12-13' },
        visited: ['unicorn', 'hare', 'hare', 'constructor'],
      }),
    ).toEqual({
      version: 1,
      food: null,
      visitor: { id: 'jay', day: '2026-12-13' },
      visited: ['hare', 'jay'],
    });
  });
});
