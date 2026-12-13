import { describe, expect, it } from 'vitest';
import { getItem } from './catalogue.js';
import { nestAlbumPages, GIFTS_PAGE, VISITS_PAGE } from './album.js';
import { emptyFeeder } from './feeder.js';
import { completedSets, isComplete, ownedOf, SETS } from './sets.js';
import { emptyWishes, WISHES } from './wishes.js';

describe('sets', () => {
  it('list items of the shop that are kept (not food), each set its own', () => {
    expect(new Set(SETS.map((s) => s.id)).size).toBe(SETS.length);
    for (const set of SETS) {
      expect(set.items.length).toBeGreaterThanOrEqual(3);
      for (const id of set.items) {
        const item = getItem(id);
        expect(item, `${set.id}: ${id}`).toBeDefined();
        expect(item!.category).not.toBe('food');
        expect(item!.starter, `${set.id}: ${id} is a starter`).toBeFalsy();
      }
    }
    expect(SETS.map((s) => s.name)).toContain('Zimní sbírka');
    expect(SETS.map((s) => s.name)).toContain('Kouzelnická sbírka');
  });

  it('a set is complete when every item is owned (owned is for ever, so it stays)', () => {
    const winter = SETS.find((s) => s.id === 'winter')!;
    const some = winter.items.slice(0, -1);
    expect(ownedOf(winter, some)).toBe(winter.items.length - 1);
    expect(isComplete(winter, some)).toBe(false);
    expect(completedSets(some)).toEqual([]);
    expect(completedSets([...winter.items, 'bow']).map((s) => s.id)).toEqual(['winter']);
  });
});

describe('the nest’s album pages', () => {
  it('"Návštěvy": a sticker per visitor, earned on the first visit; gifts and sets on the second', () => {
    const [visits, gifts] = nestAlbumPages(
      { ...emptyFeeder(), visited: ['hedgehog'] },
      { ...emptyWishes(), fulfilled: [WISHES[1].id] },
      SETS.find((s) => s.id === 'magic')!.items,
    );
    expect(visits.id).toBe(VISITS_PAGE);
    expect(visits.title).toBe('Návštěvy');
    expect(visits.total).toBe(7);
    expect(visits.earned).toBe(1);
    expect(visits.stickers.find((s) => s.id === 'visit:hedgehog')?.state).toBe('known');
    expect(visits.stickers.find((s) => s.id === 'visit:jay')?.state).toBe('new');
    expect(gifts.id).toBe(GIFTS_PAGE);
    expect(gifts.total).toBe(WISHES.length + SETS.length);
    expect(gifts.earned).toBe(2);
  });
});
