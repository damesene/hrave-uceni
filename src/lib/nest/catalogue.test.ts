import { describe, expect, it } from 'vitest';
import {
  ACORNS_PER_GAME,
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

const games = (price: number) => price / ACORNS_PER_GAME;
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

  it('puts the first items within a game or two, and something always in reach', () => {
    const lasting = forSale.filter((i) => i.category !== 'food');
    const cheapest = Math.min(...lasting.map((i) => i.price));
    expect(games(cheapest)).toBeLessThanOrEqual(1);
    // Cheap things in several categories, not one bargain.
    const cheap = lasting.filter((i) => games(i.price) <= 2);
    expect(new Set(cheap.map((i) => i.category)).size).toBeGreaterThanOrEqual(4);
  });

  it('prices most items at 2 to 4 games', () => {
    const lasting = forSale.filter((i) => i.category !== 'food' && i.category !== 'home');
    const typical = lasting.filter((i) => games(i.price) >= 2 && games(i.price) <= 4);
    expect(typical.length / lasting.length).toBeGreaterThan(0.5);
    // Nothing but a home costs more than 7 games.
    for (const item of lasting) expect(games(item.price), item.id).toBeLessThanOrEqual(7);
  });

  it('feeds the owl for a game or less', () => {
    for (const item of itemsIn('food')) expect(games(item.price), item.id).toBeLessThanOrEqual(1);
  });

  it('chains the homes in order, the treehouse a long goal', () => {
    const homes = itemsIn('home');
    expect(homes[0].starter).toBe(true);
    for (let i = 1; i < homes.length; i++) {
      expect(homes[i].requires).toBe(homes[i - 1].id);
      expect(homes[i].price).toBeGreaterThan(homes[i - 1].price);
    }
    // Several weeks at 2 to 3 games a day.
    expect(games(homes.at(-1)!.price)).toBeGreaterThanOrEqual(30);
    for (const item of ITEMS)
      if (item.requires) expect(getItem(item.requires), item.id).toBeDefined();
  });

  it('unlocks by learning and playing, never by days', () => {
    expect(getItem('wizard-hat')!.unlock).toEqual({ kind: 'known-words', count: 20 });
    const kinds = new Set(ITEMS.map((i) => i.unlock.kind));
    for (const kind of kinds)
      expect(['none', 'known-words', 'known-facts', 'games']).toContain(kind);
    const stats = { knownWords: 19, knownFacts: 0, games: 0 };
    expect(unlocked({ kind: 'known-words', count: 20 }, stats)).toBe(false);
    expect(unlocked({ kind: 'known-words', count: 20 }, { ...stats, knownWords: 20 })).toBe(true);
    expect(unlocked({ kind: 'known-facts', count: 20 }, { ...stats, knownFacts: 21 })).toBe(true);
    expect(unlocked({ kind: 'games', count: 5 }, { ...stats, games: 4 })).toBe(false);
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
    expect(unlockText({ kind: 'none' })).toBe('');
  });
});
