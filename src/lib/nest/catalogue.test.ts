import { describe, expect, it } from 'vitest';
import { ITEM_TERMS } from '../economy/numbers.js';
import {
  CATEGORIES,
  getItem,
  ITEMS,
  itemsIn,
  SCENE_SLOTS,
  STARTERS,
  unlocked,
  unlockText,
  WEAR_SLOTS,
} from './catalogue.js';

const forSale = ITEMS.filter((i) => !i.starter);

describe('nest catalogue', () => {
  it('has unique, URL-safe ids and a name and accusative for each', () => {
    const ids = ITEMS.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const item of ITEMS) {
      expect(item.id).toMatch(/^[a-z][a-z0-9-]*$/);
      expect(item.name.trim(), item.id).not.toBe('');
      expect(item.accusative.trim(), item.id).not.toBe('');
    }
  });

  it('has a few items in every category, about 50 in all', () => {
    for (const c of CATEGORIES) expect(itemsIn(c.id).length, c.id).toBeGreaterThanOrEqual(4);
    expect(ITEMS.every((i) => CATEGORIES.some((c) => c.id === i.category))).toBe(true);
    expect(ITEMS.length).toBeGreaterThanOrEqual(40);
  });

  it('puts every wearable and scene item in a known slot', () => {
    for (const item of ITEMS) {
      if (!('slot' in item)) continue;
      const slots: readonly string[] =
        item.category === 'wear' || item.category === 'bubbles' ? WEAR_SLOTS : SCENE_SLOTS;
      expect(slots, item.id).toContain(item.slot);
    }
  });

  it('starts with a home, a trick and a greeting, for free', () => {
    expect(STARTERS.map((i) => i.category).sort()).toEqual(['bubbles', 'home', 'tricks']);
    for (const item of STARTERS) expect(item.price).toBe(0);
    for (const item of forSale) expect(item.price, item.id).toBeGreaterThan(0);
  });

  it('has fixed whole prices', () => {
    for (const item of ITEMS) expect(Number.isInteger(item.price), item.id).toBe(true);
  });

  it("prices on the owner's bands: food 1 to 2, things 5 to 60, homes 30 / 60 / 100", () => {
    for (const item of itemsIn('food')) expect([1, 2], item.id).toContain(item.price);
    const things = forSale.filter((i) => i.category !== 'food' && i.category !== 'home');
    for (const item of things) {
      expect(item.price, item.id).toBeGreaterThanOrEqual(5);
      expect(item.price, item.id).toBeLessThanOrEqual(60);
    }
    // Common things (5 to 15) in several categories, so something is always in reach.
    const common = things.filter((i) => i.price <= 15);
    expect(new Set(common.map((i) => i.category)).size).toBeGreaterThanOrEqual(5);
    expect(common.length / things.length).toBeGreaterThan(0.4);
    expect(
      itemsIn('home')
        .filter((i) => !i.starter)
        .map((i) => i.price),
    ).toEqual([30, 60, 100]);
  });

  it('chains the homes in order', () => {
    const homes = itemsIn('home');
    expect(homes[0].starter).toBe(true);
    for (let i = 1; i < homes.length; i++) {
      expect(homes[i].requires).toBe(homes[i - 1].id);
      expect(homes[i].price).toBeGreaterThan(homes[i - 1].price);
    }
    for (const item of ITEMS)
      if (item.requires) expect(getItem(item.requires), item.id).toBeDefined();
  });

  it('has a price and an unlock for every item in one table, and nothing else there', () => {
    expect(Object.keys(ITEM_TERMS).sort()).toEqual(ITEMS.map((i) => i.id).sort());
  });

  it('unlocks about half the things by learning and playing, never by days', () => {
    const lasting = forSale.filter((i) => i.category !== 'food');
    const locked = lasting.filter((i) => i.unlock.kind !== 'none');
    expect(locked.length / lasting.length).toBeGreaterThan(0.4);
    expect(locked.length / lasting.length).toBeLessThan(0.65);
    const kinds = new Set(ITEMS.map((i) => i.unlock.kind));
    for (const kind of kinds)
      expect(['none', 'known-words', 'known-facts', 'games', 'stickers']).toContain(kind);
    // Learning, not only playing: words, facts and stickers each unlock something.
    for (const kind of ['known-words', 'known-facts', 'stickers']) expect(kinds).toContain(kind);
    const stats = { knownWords: 19, knownFacts: 0, games: 0, stickers: 0 };
    expect(unlocked({ kind: 'known-words', count: 20 }, stats)).toBe(false);
    expect(unlocked({ kind: 'known-words', count: 20 }, { ...stats, knownWords: 20 })).toBe(true);
    expect(unlocked({ kind: 'known-facts', count: 20 }, { ...stats, knownFacts: 21 })).toBe(true);
    expect(unlocked({ kind: 'games', count: 5 }, { ...stats, games: 4 })).toBe(false);
    expect(unlocked({ kind: 'stickers', count: 5 }, { ...stats, stickers: 5 })).toBe(true);
    expect(unlocked({ kind: 'none' }, stats)).toBe(true);
  });

  it('says what a locked item waits for in child words', () => {
    expect(unlockText({ kind: 'known-words', count: 20 })).toBe(
      'Odemkne se, až budeš umět 20 slovíček',
    );
    expect(unlockText({ kind: 'known-words', count: 3 })).toBe(
      'Odemkne se, až budeš umět 3 slovíčka',
    );
    expect(unlockText({ kind: 'known-facts', count: 1 })).toBe(
      'Odemkne se, až budeš umět 1 příklad',
    );
    expect(unlockText({ kind: 'games', count: 15 })).toBe('Odemkne se, až dohraješ 15 her');
    expect(unlockText({ kind: 'games', count: 2 })).toBe('Odemkne se, až dohraješ 2 hry');
    expect(unlockText({ kind: 'stickers', count: 10 })).toBe(
      'Odemkne se, až budeš mít 10 nálepek v albu',
    );
    expect(unlockText({ kind: 'none' })).toBe('');
  });
});
