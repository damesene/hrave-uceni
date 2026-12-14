import { describe, expect, it } from 'vitest';
import { GARDEN } from '../economy/numbers.js';
import { emptyGarden } from '../garden/garden.js';
import { ANIMAL_IDS, ANIMALS } from '../nest/animals.js';
import {
  GARDEN_YARD,
  ANIMAL_TOP,
  animalSpot,
  BED_TOP,
  bedBox,
  bedTools,
  CAN_BOX,
  FEEDING_SPOTS,
  FRIENDS_BOOK,
  BEEHIVE,
  THING_SPOTS,
  originOf,
  NEST_HIT,
  OWL,
  signBand,
  WISH_BOX,
  wishSpot,
  weedPlace,
  WORLD,
} from './layout.js';
import { PLACES, placeOfAnimal, placeOfFeeding, type PlaceId } from './places.js';
import { THING_IDS, THINGS } from './things.js';

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}
const overlaps = (a: Box, b: Box) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
const inPlace = (place: PlaceId, b: Box) => {
  const o = originOf(place);
  return (
    b.x >= o.x &&
    b.y >= o.y &&
    b.x + b.width <= o.x + WORLD.col &&
    b.y + b.height <= o.y + WORLD.row
  );
};
/** The tallest a sign gets in world units: 44px at the smallest scale (0.75). */
const SIGN = 44 / 0.75;
const BED_PLACES = Object.keys(BED_TOP) as PlaceId[];
const COLUMNS = Array.from({ length: GARDEN.maxColumns }, (_, i) => i + 1);

describe('the world', () => {
  it('the Záhonek bed stays inside its fenced yard at every width, under the gate', () => {
    const Y = GARDEN_YARD;
    for (let columns = 1; columns <= GARDEN.maxColumns; columns++)
      for (const fence of [false, true]) {
        if (columns === GARDEN.maxColumns && fence) continue;
        const b = bedBox('flowerbed', columns, fence);
        expect(b.x).toBeGreaterThanOrEqual(Y.x + 2);
        expect(b.x + b.width).toBeLessThanOrEqual(Y.x + Y.width - 2);
        expect(b.y).toBeGreaterThanOrEqual(Y.y + 44);
        expect(b.y + b.height).toBeLessThanOrEqual(Y.y + Y.height);
      }
  });

  it('is three places wide and two deep', () => {
    expect(WORLD.width).toBe(3 * WORLD.col);
    expect(WORLD.height).toBe(2 * WORLD.row);
    for (const p of PLACES)
      expect(originOf(p.id)).toEqual({ x: p.col * WORLD.col, y: p.row * WORLD.row });
  });

  it.each(BED_PLACES)(
    'the bed at %s stays in its place at every width, fence included',
    (place) => {
      for (const columns of COLUMNS)
        for (const fence of [true, false])
          expect(inPlace(place, bedBox(place, columns, fence))).toBe(true);
    },
  );

  it.each(BED_PLACES)('the can and the basket at %s stand under the bed, in its place', (place) => {
    const { can, basket } = bedTools(place);
    for (const columns of COLUMNS) {
      const bed = bedBox(place, columns, true);
      expect(can.y).toBeGreaterThanOrEqual(bed.y + bed.height);
      expect(basket.y).toBeGreaterThanOrEqual(bed.y + bed.height - 10);
    }
    expect(inPlace(place, { ...can, ...CAN_BOX })).toBe(true);
  });

  it('the signs stand where no bed, can, basket, feeding place or the owl is', () => {
    const beds = BED_PLACES.flatMap((place) => {
      const bed = bedBox(place, GARDEN.maxColumns, true);
      const { can, basket } = bedTools(place);
      return [
        bed,
        { ...can, ...CAN_BOX, height: CAN_BOX.height + 20 },
        { ...basket, width: 90, height: 80 },
      ];
    });
    const things = [
      ...beds,
      ...Object.values(FEEDING_SPOTS).map((f) => f.hit),
      ...Object.values(THING_SPOTS),
      { x: OWL.x, y: OWL.y - 30, width: OWL.width, height: 120 },
    ];
    for (const p of PLACES) {
      const o = originOf(p.id);
      const band = { x: o.x, y: signBand(p.id), width: WORLD.col, height: SIGN };
      // The place's own name above the band on a near place.
      const name = { ...band, y: band.y - SIGN };
      for (const t of things) {
        expect(overlaps(band, t), `${p.id} band`).toBe(false);
        if (p.row === 1) expect(overlaps(name, t), `${p.id} name`).toBe(false);
      }
    }
  });

  it('every animal is drawn in the world, and its wish bubble covers no feeding place', () => {
    const garden = emptyGarden();
    for (const id of ANIMAL_IDS) {
      const spot = animalSpot(id, placeOfAnimal(id, garden));
      expect(spot.x).toBeGreaterThanOrEqual(0);
      expect(spot.x).toBeLessThanOrEqual(WORLD.width);
      expect(spot.y).toBeLessThanOrEqual(WORLD.height);
      const bubble = { ...wishSpot(spot), ...WISH_BOX };
      // In the animal's own place.
      const col = Math.floor(spot.x / WORLD.col);
      expect(bubble.x, `${id} wish`).toBeGreaterThanOrEqual(col * WORLD.col);
      expect(bubble.x + bubble.width, `${id} wish`).toBeLessThanOrEqual((col + 1) * WORLD.col);
      for (const { hit } of Object.values(FEEDING_SPOTS))
        expect(overlaps(bubble, hit), `${id} wish`).toBe(false);
      expect(overlaps(bubble, THING_SPOTS.beehive), `${id} wish`).toBe(false);
    }
  });

  it('every thing of the world stands in its place, 48px at the smallest scale, clear of what is around', () => {
    const garden = emptyGarden();
    const animalBox = (id: (typeof ANIMAL_IDS)[number]) => {
      const spot = animalSpot(id, placeOfAnimal(id, garden));
      return {
        x: spot.x - 34 * spot.k,
        y: spot.y - 56 * spot.k,
        width: 68 * spot.k,
        height: 56 * spot.k,
      };
    };
    const ids = Object.keys(THING_SPOTS).sort();
    expect(ids).toEqual([...THING_IDS].sort());
    for (const id of THING_IDS) {
      const box = THING_SPOTS[id];
      const feeding = THINGS[id].feeding;
      expect(Math.min(box.width, box.height) * 0.7, id).toBeGreaterThanOrEqual(48);
      // A feeding place's fence inside its own tap area's place; the beehive at the forest edge by Louka.
      const place = feeding ? placeOfFeeding(feeding) : 'forest';
      expect(inPlace(place, box), id).toBe(true);
      const others: [string, Box][] = [
        ...Object.entries(FEEDING_SPOTS)
          .filter(([f]) => f !== feeding)
          .map(([f, s]): [string, Box] => [f, s.hit]),
        ...THING_IDS.filter((t) => t !== id).map((t): [string, Box] => [t, THING_SPOTS[t]]),
        ['nest', NEST_HIT],
        ['friends', FRIENDS_BOOK.hit],
        ['owl', { x: OWL.x, y: OWL.y - 30, width: OWL.width, height: 120 }],
        // The animals that come elsewhere (its own come only once it is built), and their wishes.
        ...ANIMAL_IDS.filter((a) => {
          const comes = ANIMALS[a].comes;
          return comes.by !== 'food' || comes.place !== feeding;
        }).flatMap((a): [string, Box][] => {
          const spot = animalSpot(a, placeOfAnimal(a, garden));
          return [
            [a, animalBox(a)],
            [`${a} wish`, { ...wishSpot(spot), ...WISH_BOX }],
          ];
        }),
      ];
      for (const [name, b] of others) expect(overlaps(box, b), `${id} and ${name}`).toBe(false);
      for (const p of BED_PLACES)
        expect(overlaps(box, bedBox(p, GARDEN.maxColumns, true)), `${id} and the bed at ${p}`).toBe(
          false,
        );
    }
    // The hive's drawing (about 44 × 62 over its foot) inside its tap area.
    const hive = THING_SPOTS.beehive;
    expect(BEEHIVE.x - 22).toBeGreaterThanOrEqual(hive.x);
    expect(BEEHIVE.x + 22).toBeLessThanOrEqual(hive.x + hive.width);
    expect(BEEHIVE.y - 62).toBeGreaterThanOrEqual(hive.y);
    expect(BEEHIVE.y).toBeLessThanOrEqual(hive.y + hive.height);
  });

  it('no animal stands under the signs of its place', () => {
    const garden = emptyGarden();
    for (const id of ANIMAL_IDS) {
      const place = placeOfAnimal(id, garden);
      for (const p of BED_PLACES.includes(place) ? BED_PLACES : [place]) {
        const spot = animalSpot(id, p);
        const box = {
          x: spot.x - 34 * spot.k,
          y: spot.y - 56 * spot.k,
          width: 68 * spot.k,
          height: 56 * spot.k,
        };
        const o = originOf(p);
        const band = { x: o.x, y: signBand(p), width: WORLD.col, height: SIGN };
        expect(overlaps(box, band), `${id} at ${p}`).toBe(false);
      }
    }
  });

  it("the friends' book stands in the nest's place, clear of everything there, 48px at the smallest scale", () => {
    const { hit } = FRIENDS_BOOK;
    expect(inPlace('nest', hit)).toBe(true);
    expect(Math.min(hit.width, hit.height) * 0.7).toBeGreaterThanOrEqual(48);
    // Its drawing (about 64 × 58 over its foot) inside its tap area.
    expect(FRIENDS_BOOK.x - 32 * FRIENDS_BOOK.k).toBeGreaterThanOrEqual(hit.x);
    expect(FRIENDS_BOOK.x + 32 * FRIENDS_BOOK.k).toBeLessThanOrEqual(hit.x + hit.width);
    expect(FRIENDS_BOOK.y - 58 * FRIENDS_BOOK.k).toBeGreaterThanOrEqual(hit.y);
    expect(FRIENDS_BOOK.y).toBeLessThanOrEqual(hit.y + hit.height);
    const garden = emptyGarden();
    const animals = ANIMAL_IDS.map((id) => animalSpot(id, placeOfAnimal(id, garden)));
    const things: [string, Box][] = [
      ...Object.entries(FEEDING_SPOTS).map(([id, f]): [string, Box] => [id, f.hit]),
      ['owl', { x: OWL.x, y: OWL.y - 30, width: OWL.width, height: 120 }],
      ['nest', NEST_HIT],
      ['signs', { x: 0, y: signBand('nest'), width: WORLD.col, height: SIGN }],
      ...animals.map((spot, i): [string, Box] => [
        ANIMAL_IDS[i]!,
        {
          x: spot.x - 34 * spot.k,
          y: spot.y - 56 * spot.k,
          width: 68 * spot.k,
          height: 56 * spot.k,
        },
      ]),
      ...animals.map((spot, i): [string, Box] => [
        `${ANIMAL_IDS[i]} wish`,
        { ...wishSpot(spot), ...WISH_BOX },
      ]),
    ];
    for (const [name, box] of things) expect(overlaps(hit, box), name).toBe(false);
  });

  it('a weed stands in its free cell, or at the foot of its plant, inside the bed', () => {
    const area = {
      columns: 2,
      plants: [{ seed: 'strawberry', col: 0, row: 0, growth: 0, produce: 0, cared: false }],
    };
    expect(weedPlace(area, { col: 1, row: 1 })).toEqual({ col: 1, row: 1, span: 1 });
    expect(weedPlace(area, { col: 0, row: 0 })).toEqual({ col: 0, row: 0, span: 1 });
    for (let col = 0; col < 2; col++)
      for (let row = 0; row < GARDEN.rows; row++) {
        const c = weedPlace(area, { col, row });
        expect(c.col).toBeLessThan(2);
        expect(c.row).toBeLessThan(GARDEN.rows);
      }
  });

  it('the garden animals stand apart: no two animals of a place overlap, none in a bed', () => {
    const garden = emptyGarden();
    const boxes = ANIMAL_IDS.map((id) => {
      const spot = animalSpot(id, placeOfAnimal(id, garden));
      return {
        id,
        box: {
          x: spot.x - 26 * spot.k,
          y: spot.y - 40 * spot.k,
          width: 52 * spot.k,
          height: 40 * spot.k,
        },
      };
    });
    for (const a of boxes)
      for (const b of boxes)
        if (a.id < b.id) expect(overlaps(a.box, b.box), `${a.id} and ${b.id}`).toBe(false);
    for (const place of ['flowerbed', 'meadow'] as const) {
      const bed = bedBox(place, GARDEN.maxColumns, false);
      for (const { id, box } of boxes)
        expect(overlaps(box, bed), `${id} in the ${place} bed`).toBe(false);
    }
  });

  it("a wish bubble sits just over its friend's head (where nothing is above it)", () => {
    for (const id of ['snail', 'mouse', 'ladybird', 'butterfly'] as const) {
      const spot = animalSpot(id, placeOfAnimal(id, emptyGarden()));
      const bubble = wishSpot(spot);
      const head = spot.y - ANIMAL_TOP[id] * spot.k;
      if (bubble.y + WISH_BOX.height <= head)
        expect(head - (bubble.y + WISH_BOX.height), id).toBeLessThan(20);
    }
  });

  it("a tree's weed stands at its foot, in the middle of its block, bigger", () => {
    const tree = { seed: 'apple', col: 0, row: 0, growth: 9, produce: 0, cared: false };
    expect(weedPlace({ columns: 2, plants: [tree] }, { col: 0, row: 0 })).toEqual({
      col: 0.5,
      row: 1,
      span: 2,
    });
  });
});
