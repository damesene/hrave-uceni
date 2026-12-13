import { describe, expect, it } from 'vitest';
import { getItem } from './catalogue.js';
import { nestAlbumPages, GIFTS_PAGE, VISITS_PAGE } from './album.js';
import { ANIMAL_IDS, emptyAnimals } from './animals.js';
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
  it('"Kamarádi": every animal, not yet, visiting (N ze 3) or a friend; gifts and sets', () => {
    const [friends, gifts] = nestAlbumPages(
      { ...emptyAnimals(), visits: { hedgehog: 3, jay: 2 } },
      { ...emptyWishes(), fulfilled: [WISHES[1].id] },
      SETS.find((s) => s.id === 'magic')!.items,
    );
    expect(friends.id).toBe(VISITS_PAGE);
    expect(friends.title).toBe('Kamarádi');
    expect(friends.total).toBe(ANIMAL_IDS.length);
    expect(friends.earned).toBe(1);
    const at = (id: string) => friends.stickers.find((s) => s.id === `animal:${id}`)!;
    expect(at('hedgehog')).toMatchObject({ state: 'known', picture: { animal: 'hedgehog' } });
    expect(at('jay')).toMatchObject({ state: 'learning', caption: 'Sojka 2 ze 3' });
    expect(at('deer').state).toBe('new');
    expect(gifts.id).toBe(GIFTS_PAGE);
    expect(gifts.total).toBe(WISHES.length + SETS.length);
    expect(gifts.earned).toBe(2);
  });
});
