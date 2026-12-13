import { describe, expect, it } from 'vitest';
import {
  emptyWishes,
  fulfil,
  joyToday,
  normalizeWishes,
  syncWishes,
  WISHES,
  type WishState,
} from './wishes.js';

const games = (n: number, from = 1) =>
  Array.from({ length: n }, (_, i) => ({ id: `g${from + i}` }));
/** Local time on a December 2026 day. */
const day = (d: number, h = 12) => new Date(2026, 11, d, h).getTime();

describe('wishes', () => {
  it('the first wish comes after 5 games', () => {
    let s = syncWishes(emptyWishes(), games(3), day(1)).state;
    expect(s.open).toBeNull();
    const r = syncWishes(s, games(5), day(1));
    expect(r.opened?.id).toBe(WISHES[0].id);
    s = r.state;
    expect(s.open).toEqual({ id: WISHES[0].id, day: '2026-12-01' });
    expect(s.games).toBe(0);
  });

  it('a new wish needs 5 games AND 2 days since the last one, and at most one is open', () => {
    let s = syncWishes(emptyWishes(), games(5), day(1)).state;
    // Open: more games bring nothing new.
    s = syncWishes(s, games(15), day(5)).state;
    expect(s.open?.id).toBe(WISHES[0].id);
    s = fulfil(s, day(5));
    // 10 games counted since, but the last wish appeared on the 1st: day 3 is 2 days later.
    expect(syncWishes(s, games(15), day(2, 23)).opened).toBeNull();
    const r = syncWishes(s, games(15), day(3, 0));
    expect(r.opened?.id).toBe(WISHES[1].id);
    s = r.state;
    s = fulfil(s, day(3));
    // Two days later but only 4 games.
    s = syncWishes(s, games(19), day(6)).state;
    expect(s.open).toBeNull();
    expect(s.games).toBe(4);
    s = syncWishes(s, games(20), day(6)).state;
    expect(s.open?.id).toBe(WISHES[2].id);
  });

  it('days are local days: 2 calendar days, not 48 hours', () => {
    let s = syncWishes(emptyWishes(), games(5), day(1, 23)).state;
    s = fulfil(s, day(1, 23));
    expect(syncWishes(s, games(10), day(3, 0)).opened).not.toBeNull();
  });

  it('a wish never expires', () => {
    const s = syncWishes(emptyWishes(), games(5), day(1)).state;
    const later = syncWishes(s, games(5), new Date(2027, 5, 1).getTime()).state;
    expect(later.open).toEqual(s.open);
  });

  it('a clock moved forward and back never makes a wish wait for a far date', () => {
    // The clock was a year ahead when the first wish came.
    let s = syncWishes(emptyWishes(), games(5), new Date(2027, 11, 1).getTime()).state;
    s = fulfil(s, new Date(2027, 11, 1).getTime());
    // Back to the right date: the 2 days start again from today.
    s = syncWishes(s, games(10), day(1)).state;
    expect(s.open).toBeNull();
    expect(s.lastDay).toBe('2026-12-01');
    expect(syncWishes(s, games(10), day(2)).opened).toBeNull();
    expect(syncWishes(s, games(10), day(3)).opened).not.toBeNull();
  });

  it('fulfilling gives joy that day and a sticker once', () => {
    let s: WishState = syncWishes(emptyWishes(), games(5), day(1)).state;
    s = fulfil(s, day(4));
    expect(s.open).toBeNull();
    expect(s.fulfilled).toEqual([WISHES[0].id]);
    expect(joyToday(s, day(4, 20))?.id).toBe(WISHES[0].id);
    expect(joyToday(s, day(5))).toBeNull();
    expect(fulfil(s, day(5))).toBe(s);
  });

  it('cycles through the wishes, each sticker once', () => {
    let s = emptyWishes();
    for (let i = 0; i <= WISHES.length; i++) {
      s = syncWishes(s, games(5, 1 + i * 5), day(1 + 2 * i)).state;
      s = fulfil(s, day(1 + 2 * i));
    }
    expect(s.made).toBe(WISHES.length + 1);
    expect(s.fulfilled).toHaveLength(WISHES.length);
  });

  it('storage: reads back what it wrote, anything broken as none', () => {
    const s = fulfil(syncWishes(emptyWishes(), games(5), day(1)).state, day(2));
    expect(normalizeWishes(JSON.parse(JSON.stringify(s)))).toEqual(s);
    expect(normalizeWishes({ version: 1, open: { id: 'x', day: '2026-12-01' }, made: -1 })).toEqual(
      emptyWishes(),
    );
    expect(WISHES.every((w) => w.gift.price >= 1)).toBe(true);
    expect(new Set(WISHES.map((w) => w.id)).size).toBe(WISHES.length);
  });
});
