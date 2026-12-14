/**
 * The owl's world (owner, "the owl's world"): one 2D landscape of places on
 * a grid, as data. A place is a garden area of a grade (its bed, a can and
 * a basket), a feeding place of the animals, the nest tree, or scenery. The
 * world page lays them out from this registry, so a new grade's area
 * (Jezírko 3, Sad 4) is a new entry here with its cell, and its drawing.
 * Pure; relative imports only (the thoughts use it).
 *
 * The first world: the far row Rybníček, Louka (grade 2), Les with the
 * krmelec; the near row Hnízdo (the tree with the nest, the bird feeder on
 * its branch, the squirrel's nut bowl at its foot), Záhonek (grade 1), U
 * plotu with the bowl.
 */
import {
  animalsToday,
  ANIMALS,
  type AnimalId,
  type AnimalsState,
  type FeedingPlaceId,
} from '../nest/animals.js';
import { harvestYield, openAreas, type GardenState } from '../garden/garden.js';
import type { AreaId } from '../garden/seeds.js';

export type PlaceId = 'pond' | 'meadow' | 'forest' | 'nest' | 'flowerbed' | 'fence';

export interface Place {
  id: PlaceId;
  /** Its name on the signposts ("Záhonek"). */
  name: string;
  /** Its cell in the world's grid (column from the left, row from the far one). */
  col: number;
  row: number;
  /** What is there: the nest tree, a garden area, the feeding places, or only scenery. */
  kind: 'nest' | 'area' | 'feeding' | 'scenery';
  /** A garden area's id (kind `area`). */
  area?: AreaId;
  /** The feeding places at it. */
  feeding?: readonly FeedingPlaceId[];
}

export const PLACES: readonly Place[] = [
  { id: 'pond', name: 'Rybníček', col: 0, row: 0, kind: 'scenery' },
  { id: 'meadow', name: 'Louka', col: 1, row: 0, kind: 'area', area: 'meadow' },
  { id: 'forest', name: 'Les', col: 2, row: 0, kind: 'feeding', feeding: ['krmelec'] },
  {
    id: 'nest',
    name: 'Hnízdo',
    col: 0,
    row: 1,
    kind: 'nest',
    feeding: ['bird-feeder', 'nut-bowl'],
  },
  { id: 'flowerbed', name: 'Záhonek', col: 1, row: 1, kind: 'area', area: 'flowerbed' },
  { id: 'fence', name: 'U plotu', col: 2, row: 1, kind: 'feeding', feeding: ['bowl'] },
];

export const PLACE_IDS = PLACES.map((p) => p.id);
export const isPlaceId = (v: unknown): v is PlaceId =>
  typeof v === 'string' && (PLACE_IDS as readonly string[]).includes(v);

const BY_ID = new Map(PLACES.map((p) => [p.id, p]));
export const getPlace = (id: PlaceId): Place => BY_ID.get(id)!;

/** The grid's size in places. */
export const WORLD_COLS = Math.max(...PLACES.map((p) => p.col)) + 1;
export const WORLD_ROWS = Math.max(...PLACES.map((p) => p.row)) + 1;

/** The place at a cell, or null. */
export const placeAt = (col: number, row: number): Place | null =>
  PLACES.find((p) => p.col === col && p.row === row) ?? null;

/** The place of a garden area, or null (an area with no place yet: grades 3 and 4). */
export const placeOfArea = (area: string): PlaceId | null =>
  PLACES.find((p) => p.area === area)?.id ?? null;

/** The place of a feeding place. */
export const placeOfFeeding = (feeding: FeedingPlaceId): PlaceId =>
  PLACES.find((p) => p.feeding?.includes(feeding))!.id;

/** The open areas that have a place in the world, in data order. */
export const worldAreas = (garden: GardenState): AreaId[] =>
  openAreas(garden).filter((a) => placeOfArea(a));

/**
 * Where an animal stays: a feeding animal at its feeding place, the owlet
 * on the nest tree, the other garden animals at the first open bed (the
 * mouse by its basket).
 */
export function placeOfAnimal(id: AnimalId, _garden: GardenState): PlaceId {
  const comes = ANIMALS[id].comes;
  if (comes.by === 'food') return placeOfFeeding(comes.place);
  return GARDEN_HOMES[id] ?? 'nest';
}

/**
 * Where the garden animals stay (owner, 2026-12-14: not crowded by the beds):
 * on the ground round the tree while there is room, the rest by the pond.
 */
const GARDEN_HOMES: Partial<Record<AnimalId, PlaceId>> = {
  owlet: 'nest',
  snail: 'nest',
  mouse: 'nest',
  ladybird: 'pond',
  butterfly: 'pond',
};

/** The animals shown at a place: today's visitors and the friends who stay there. */
export function animalsAt(
  place: PlaceId,
  animals: AnimalsState,
  friends: readonly AnimalId[],
  garden: GardenState,
  today: string,
): AnimalId[] {
  const here = new Set<AnimalId>([...animalsToday(animals, today), ...friends]);
  return [...here].filter((id) => placeOfAnimal(id, garden) === place);
}

/** The place of the first area with ripe produce, or null. */
export function placeWithFruit(garden: GardenState): PlaceId | null {
  const area = worldAreas(garden).find((a) =>
    garden.areas[a]!.plants.some((p) => harvestYield(p) > 0),
  );
  return area ? placeOfArea(area) : null;
}

/** Which open area each weed stands in (round robin over the areas shown), in order. */
export function weedAreas(garden: GardenState): AreaId[] {
  const areas = worldAreas(garden);
  if (!areas.length) return [];
  return Array.from({ length: garden.weeds }, (_, i) => areas[i % areas.length]!);
}
