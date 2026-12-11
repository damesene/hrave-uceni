import { describe, expect, it } from 'vitest';
import type { CauldronCustomer, CauldronIngredient } from '#lib/content/types.js';
import {
  brewKind,
  cauldronRound,
  liquidColor,
  mixColors,
  WATER_COLOR,
  type CauldronAmounts,
} from './cauldron.js';

const INGREDIENTS: CauldronIngredient[] = [
  { id: 'frog', name: 'Žabí sliz', emoji: '🐸', color: '#00ff00' },
  { id: 'fire', name: 'Ohnivý květ', emoji: '🔥', color: '#ff0000' },
  { id: 'ice', name: 'Ledový krystal', emoji: '🧊', color: '#0000ff' },
];

describe('cauldronRound', () => {
  const amounts: CauldronAmounts = {
    recipe: { name: 'Lektvar síly', ings: ['ice', 'frog'] },
    amounts: [3, 4],
    total: 7,
    unknownIdx: 1,
  };
  const witch: CauldronCustomer = { name: 'Čarodějnice', emoji: '🧙', templates: [] };

  it('lists the recipe ingredients in recipe order, hiding the unknown amount', () => {
    const round = cauldronRound(amounts, INGREDIENTS, {
      speaker: witch,
      template: 'Uvař mi {potion}!',
    });
    expect(round.ingredients).toEqual([
      { id: 'ice', name: 'Ledový krystal', emoji: '🧊', color: '#0000ff', amount: 3 },
      { id: 'frog', name: 'Žabí sliz', emoji: '🐸', color: '#00ff00', amount: null },
    ]);
    expect(round).toMatchObject({
      recipeName: 'Lektvar síly',
      customerName: 'Čarodějnice',
      customerEmoji: '🧙',
      customerLine: 'Uvař mi Lektvar síly!',
      total: 7,
      correctAnswer: 4,
      unknownIdx: 1,
    });
  });
});

describe('brewKind', () => {
  it('is perfect only for the exact amount', () => {
    expect(brewKind(5, 5)).toBe('perfect');
  });
  it('is weak when 1 or 2 off, either way', () => {
    expect(brewKind(4, 5)).toBe('weak');
    expect(brewKind(7, 5)).toBe('weak');
  });
  it('explodes when 3 or more off', () => {
    expect(brewKind(2, 5)).toBe('explosion');
    expect(brewKind(8, 5)).toBe('explosion');
  });
});

describe('mixColors', () => {
  it('averages each channel and rounds', () => {
    expect(mixColors(['#000000', '#ffffff'])).toBe('#808080');
    expect(mixColors(['#ff0000', '#00ff00', '#0000ff'])).toBe('#555555');
  });
  it('keeps a single colour', () => {
    expect(mixColors([WATER_COLOR])).toBe(WATER_COLOR);
  });
});

describe('liquidColor', () => {
  const ings = INGREDIENTS;
  it('is water before anything drops in', () => {
    expect(liquidColor(ings, 1, 0, false)).toBe(WATER_COLOR);
  });
  it('mixes the known ingredients in recipe order, skipping the unknown', () => {
    expect(liquidColor(ings, 1, 1, false)).toBe(mixColors([WATER_COLOR, '#00ff00']));
    expect(liquidColor(ings, 1, 2, false)).toBe(mixColors([WATER_COLOR, '#00ff00', '#0000ff']));
    expect(liquidColor(ings, 1, 9, false)).toBe(mixColors([WATER_COLOR, '#00ff00', '#0000ff']));
  });
  it('adds the weighed ingredient once it is in', () => {
    expect(liquidColor(ings, 1, 2, true)).toBe(
      mixColors([WATER_COLOR, '#00ff00', '#0000ff', '#ff0000']),
    );
  });
});
