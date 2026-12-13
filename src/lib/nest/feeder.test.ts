import { describe, expect, it } from 'vitest';
import { nestAlbumPages } from './album.js';
import { emptySets } from './sets.js';
import { emptyWishes } from './wishes.js';
import {
  emptyFeeder,
  FEEDER_FOODS,
  fill,
  normalizeFeeder,
  syncFeeder,
  visitorToday,
  VISITORS,
} from './feeder.js';

const games = (...ids: string[]) => ids.map((id) => ({ id }));
/** Local noon of a December 2026 day. */
const day = (d: number, h = 12) => new Date(2026, 11, d, h).getTime();

const synced = () => syncFeeder(emptyFeeder(), games('a'), day(13)).state;

describe('feeder', () => {
  it('every food brings its own visitor, and each visitor has one food', () => {
    expect(new Set(FEEDER_FOODS.map((f) => f.visitor)).size).toBe(FEEDER_FOODS.length);
    expect(new Set(FEEDER_FOODS.map((f) => f.visitor))).toEqual(new Set(Object.keys(VISITORS)));
    expect(FEEDER_FOODS.filter((f) => f.unlock.kind !== 'none').length).toBeGreaterThanOrEqual(2);
    for (const f of FEEDER_FOODS) expect(f.price).toBeGreaterThanOrEqual(1);
  });

  it('every visitor has an album sticker on "Návštěvy"', () => {
    const [visits] = nestAlbumPages(emptyFeeder(), emptyWishes(), emptySets());
    expect(visits.stickers.map((s) => s.id)).toEqual(
      Object.keys(VISITORS).map((id) => `visit:${id}`),
    );
  });

  it('the visitor comes with the next game, decided by the food, and stays that local day', () => {
    let s = fill(synced(), 'apple');
    expect(s.food).toBe('apple');
    // Looking again without a game: nobody yet.
    let r = syncFeeder(s, games('a'), day(13, 15));
    expect(r.arrived).toBeNull();
    expect(r.state.food).toBe('apple');
    r = syncFeeder(r.state, games('a', 'b'), day(13, 18));
    expect(r).toMatchObject({ arrived: 'hedgehog', first: true });
    s = r.state;
    expect(s.food).toBeNull();
    expect(visitorToday(s, day(13, 23))).toBe('hedgehog');
    expect(visitorToday(s, day(14, 0))).toBeNull();
    // A clock that went back a day does not show it either (and keeps the sticker).
    expect(visitorToday(s, day(12))).toBeNull();
    expect(s.visited).toEqual(['hedgehog']);
  });

  it('is the same every time: the same food and games give the same visitor', () => {
    const run = () =>
      syncFeeder(fill(synced(), 'acorns'), games('a', 'b', 'c'), day(13)).state.visitor;
    expect(run()).toEqual(run());
    expect(run()).toEqual({ id: 'squirrel', day: '2026-12-13' });
  });

  it('a second visit of a species is no new sticker; no food, no visitor', () => {
    let s = syncFeeder(fill(synced(), 'seeds'), games('a', 'b'), day(13)).state;
    const again = syncFeeder(fill(s, 'seeds'), games('a', 'b', 'c'), day(14));
    expect(again).toMatchObject({ arrived: 'sparrow', first: false });
    expect(again.state.visited).toEqual(['sparrow']);
    s = syncFeeder(again.state, games('d'), day(14)).state;
    expect(s.visitor?.day).toBe('2026-12-14');
  });

  it('food goes in only when the feeder is empty', () => {
    const s = fill(synced(), 'apple');
    expect(fill(s, 'seeds')).toBe(s);
    expect(fill(synced(), 'nope').food).toBeNull();
  });

  it('the first sync only notes the games already played', () => {
    const r = syncFeeder(fill(emptyFeeder(), 'apple'), games('a', 'b'), day(13));
    expect(r.arrived).toBeNull();
    expect(r.state.food).toBe('apple');
  });

  it('storage: reads back what it wrote, anything broken as empty', () => {
    const s = syncFeeder(fill(synced(), 'berries'), games('a', 'b'), day(13)).state;
    expect(normalizeFeeder(JSON.parse(JSON.stringify(s)))).toEqual(s);
    expect(normalizeFeeder({ version: 1, food: 'cake', visited: ['jay', 'lion', 'jay'] })).toEqual({
      ...emptyFeeder(),
      visited: ['jay'],
    });
    expect(normalizeFeeder('x')).toEqual(emptyFeeder());
  });
});
