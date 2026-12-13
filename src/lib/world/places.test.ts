import { describe, expect, it } from 'vitest';
import { emptyGarden, openArea, type GardenState } from '../garden/garden.js';
import { AREA_IDS } from '../garden/seeds.js';
import { ANIMAL_IDS, FEEDING_PLACE_IDS, emptyAnimals } from '../nest/animals.js';
import {
  animalsAt,
  placeAt,
  placeOfAnimal,
  placeOfArea,
  placeOfFeeding,
  PLACES,
  weedAreas,
  WORLD_COLS,
  WORLD_ROWS,
  worldAreas,
} from './places.js';

describe('the world (places registry)', () => {
  it('fills its grid, one place a cell, each id once', () => {
    expect(new Set(PLACES.map((p) => p.id)).size).toBe(PLACES.length);
    expect(PLACES).toHaveLength(WORLD_COLS * WORLD_ROWS);
    for (let row = 0; row < WORLD_ROWS; row++)
      for (let col = 0; col < WORLD_COLS; col++)
        expect(placeAt(col, row), `${col},${row}`).not.toBeNull();
  });

  it('every feeding place stands in exactly one place; areas of grades 1 and 2 have theirs', () => {
    for (const f of FEEDING_PLACE_IDS)
      expect(
        PLACES.filter((p) => p.feeding?.includes(f)),
        f,
      ).toHaveLength(1);
    expect(placeOfArea('flowerbed')).toBe('flowerbed');
    expect(placeOfArea('meadow')).toBe('meadow');
    // Jezírko and Sad (grades 3, 4) have no place yet: data only.
    expect(AREA_IDS.filter((a) => !placeOfArea(a))).toEqual(['pond', 'orchard']);
    expect(placeOfFeeding('krmelec')).toBe('forest');
    expect(placeOfFeeding('bird-feeder')).toBe('nest');
  });

  it('every animal has its place; garden animals stay at the first open bed', () => {
    const g: GardenState = openArea(emptyGarden(), 'meadow');
    for (const id of ANIMAL_IDS) expect(PLACES.map((p) => p.id)).toContain(placeOfAnimal(id, g));
    expect(placeOfAnimal('snail', g)).toBe('meadow');
    expect(placeOfAnimal('snail', emptyGarden())).toBe('flowerbed');
    expect(placeOfAnimal('owlet', g)).toBe('nest');
    expect(placeOfAnimal('deer', g)).toBe('forest');
  });

  it("a place shows today's visitors and the friends who stay there", () => {
    const a = { ...emptyAnimals(), today: { day: '2026-12-13', ids: ['hare' as const] } };
    expect(animalsAt('forest', a, ['deer', 'sparrow'], emptyGarden(), '2026-12-13')).toEqual([
      'hare',
      'deer',
    ]);
    expect(animalsAt('forest', a, [], emptyGarden(), '2026-12-14')).toEqual([]);
  });

  it('weeds stand round robin in the open beds shown', () => {
    let g = openArea(openArea(emptyGarden(), 'flowerbed'), 'meadow');
    expect(worldAreas(g)).toEqual(['flowerbed', 'meadow']);
    g = { ...g, weeds: 3 };
    expect(weedAreas(g)).toEqual(['flowerbed', 'meadow', 'flowerbed']);
    expect(weedAreas({ ...emptyGarden(), weeds: 2 })).toEqual([]);
  });
});
