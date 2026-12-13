import { describe, expect, it } from 'vitest';
import { GIFT_PRICES } from '../economy/numbers.js';
import { ITEMS } from './catalogue.js';
import {
  countGame as countFor,
  FRIEND_WISHES,
  forOwned,
  hasFriend,
  emptyWishes,
  fulfil,
  getWish,
  joyToday,
  normalizeWishes,
  WISHES,
  type WishState,
} from './wishes.js';

/** A December 2026 day, `YYYY-MM-DD`. */
const day = (d: number) => `2026-12-${String(d).padStart(2, '0')}`;

/** Every catalogue friend owned (the order of wishes as in `WISHES`). */
const FRIENDS = ITEMS.filter((i) => i.category === 'friends').map((i) => i.id);
const countGame = (s: WishState, on: string) => countFor(s, on, FRIENDS);

/** `n` games finished on the local day `on`. */
function play(s: WishState, n: number, on: string): WishState {
  for (let i = 0; i < n; i++) s = countGame(s, on);
  return s;
}

describe('wishes', () => {
  it('the first wish comes with the 5th game', () => {
    let s = play(emptyWishes(), 4, day(1));
    expect(s.open).toBeNull();
    s = countGame(s, day(1));
    expect(s.open).toEqual({ id: WISHES[0].id, day: day(1) });
    expect(s.games).toBe(0);
  });

  it('a new wish needs 5 games AND 2 days since the last one, and at most one is open', () => {
    let s = play(emptyWishes(), 5, day(1));
    // Open: more games bring nothing new.
    s = play(s, 10, day(5));
    expect(s.open?.id).toBe(WISHES[0].id);
    s = fulfil(s, day(5));
    // Games on the 2nd: only one day after the last wish's day.
    s = play(s, 5, day(2));
    expect(s.open).toBeNull();
    s = countGame(s, day(3));
    expect(s.open).toEqual({ id: WISHES[1].id, day: day(3) });
    s = fulfil(s, day(3));
    // Two days later but only 4 games.
    s = play(s, 4, day(6));
    expect(s.open).toBeNull();
    s = countGame(s, day(6));
    expect(s.open?.id).toBe(WISHES[2].id);
  });

  it('a wish never expires', () => {
    const s = play(emptyWishes(), 5, day(1));
    expect(play(s, 50, '2027-06-01').open).toEqual(s.open);
  });

  it('a clock moved forward and back never makes a wish wait for a far date', () => {
    // The clock was a year ahead when the first wish came.
    let s = fulfil(play(emptyWishes(), 5, '2027-12-01'), '2027-12-01');
    // Back to the right date: the 2 days start again from that day.
    s = play(s, 5, day(1));
    expect(s.open).toBeNull();
    expect(s.lastDay).toBe(day(1));
    expect(countGame(s, day(2)).open).toBeNull();
    expect(countGame(s, day(3)).open).not.toBeNull();
  });

  it('fulfilling gives joy that day and a sticker once', () => {
    let s = play(emptyWishes(), 5, day(1));
    s = fulfil(s, day(4));
    expect(s.open).toBeNull();
    expect(s.fulfilled).toEqual([WISHES[0].id]);
    expect(joyToday(s, day(4))?.id).toBe(WISHES[0].id);
    expect(joyToday(s, day(5))).toBeNull();
    expect(fulfil(s, day(5))).toBe(s);
  });

  it('cycles through the wishes, each sticker once', () => {
    let s = emptyWishes();
    for (let i = 0; i <= WISHES.length; i++)
      s = fulfil(
        play(s, 5, new Date(Date.UTC(2027, 0, 10 + 2 * i)).toISOString().slice(0, 10)),
        day(1),
      );
    expect(s.made).toBe(WISHES.length + 1);
    expect(s.fulfilled).toHaveLength(WISHES.length);
  });

  it('storage: reads back what it wrote, anything broken as none', () => {
    const s = fulfil(play(emptyWishes(), 5, day(1)), day(2));
    expect(normalizeWishes(JSON.parse(JSON.stringify(s)))).toEqual(s);
    expect(normalizeWishes({ version: 1, open: { id: 'x', day: day(1) }, made: -1 })).toEqual(
      emptyWishes(),
    );
    expect(WISHES.every((w) => w.gift.price >= 1)).toBe(true);
    expect(new Set(WISHES.map((w) => w.id)).size).toBe(WISHES.length);
    expect(Object.keys(GIFT_PRICES).sort()).toEqual(WISHES.map((w) => w.id).sort());
  });

  it('only friends the child owns wish: every catalogue friend has 1 to 3, nobody else', () => {
    expect(Object.keys(FRIEND_WISHES).sort()).toEqual([...FRIENDS].sort());
    for (const [friend, { wishes }] of Object.entries(FRIEND_WISHES)) {
      expect(wishes.length, friend).toBeGreaterThanOrEqual(1);
      expect(wishes.length, friend).toBeLessThanOrEqual(3);
    }
    for (const w of WISHES) expect(FRIENDS, w.id).toContain(w.friend);
    // No friend: games count, no wish; the first friend then wishes.
    let s = emptyWishes();
    for (let i = 0; i < 8; i++) s = countFor(s, day(1), []);
    expect(s.open).toBeNull();
    expect(hasFriend([])).toBe(false);
    s = countFor(s, day(1), ['bow', 'hedgehog']);
    expect(getWish(s.open!.id)?.friend).toBe('hedgehog');
    // The wisher among owned friends, deterministically in `WISHES` order.
    expect(countFor(play(emptyWishes(), 4, day(1)), day(1), ['snail', 'mouse']).open?.id).toBe(
      'snail-lettuce',
    );
  });

  it('drops an open wish whose friend is not owned (stored before the rule, or a hare)', () => {
    const s = play(emptyWishes(), 5, day(1));
    expect(s.open?.id).toBe('ladybird-flower');
    expect(forOwned(s, ['ladybird'])).toBe(s);
    expect(forOwned(s, ['snail']).open).toBeNull();
    expect(normalizeWishes(JSON.parse(JSON.stringify(s)), ['snail']).open).toBeNull();
    expect(
      normalizeWishes({ ...s, open: { id: 'hare-carrot', day: day(1) } }, FRIENDS).open,
    ).toBeNull();
  });
});
