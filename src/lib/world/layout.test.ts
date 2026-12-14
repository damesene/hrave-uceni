import { describe, expect, it } from 'vitest';
import { GARDEN } from '../economy/numbers.js';
import { emptyGarden } from '../garden/garden.js';
import { ANIMAL_IDS, ANIMALS } from '../nest/animals.js';
import {
  GARDEN_YARD,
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
  SKY_ITEM,
  skyItemSkies,
  SPELL_SKY,
  spellSkies,
  WISH_BOX,
  wishSpot,
  weedCells,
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

  it('weeds stand on free cells first, then at the foot of a plant, inside the bed', () => {
    const area = {
      columns: 2,
      plants: [{ seed: 'daisy', col: 0, row: 0, growth: 0, produce: 0, cared: false }],
    };
    const cells = weedCells(area, 4);
    expect(cells).toHaveLength(4);
    expect(cells.slice(0, 3).map(({ col, row }) => `${col}:${row}`)).toEqual(['1:0', '0:1', '1:1']);
    expect(cells[3]).toEqual({ col: 0, row: 0, span: 1 });
    for (const c of cells) {
      expect(c.col).toBeLessThan(2);
      expect(c.row).toBeLessThan(GARDEN.rows);
    }
  });

  it('the garden animals stay by their bed, never in it, their wish bubbles off the can and the basket', () => {
    for (const place of ['flowerbed', 'meadow'] as const) {
      const bed = bedBox(place, GARDEN.maxColumns, false);
      const { can, basket } = bedTools(place);
      for (const id of ['ladybird', 'butterfly', 'snail', 'mouse'] as const) {
        const spot = animalSpot(id, place);
        const body = {
          x: spot.x - 30 * spot.k,
          y: spot.y - 50 * spot.k,
          width: 60 * spot.k,
          height: 50 * spot.k,
        };
        expect(
          overlaps(body, { x: bed.x, y: bed.y + 8, width: bed.width, height: bed.height - 8 }),
          `${id} at ${place}`,
        ).toBe(false);
        const bubble = { ...wishSpot(spot), ...WISH_BOX };
        expect(overlaps(bubble, { ...can, ...CAN_BOX }), `${id}'s wish over the can`).toBe(false);
        expect(
          overlaps(bubble, { ...basket, width: 92, height: 80 }),
          `${id}'s wish over the basket`,
        ).toBe(false);
      }
    }
  });

  it("a tree's weed stands at its foot, in the middle of its block, bigger", () => {
    const tree = { seed: 'cherry', col: 0, row: 0, growth: 9, produce: 0, cared: false };
    expect(weedCells({ columns: 2, plants: [tree] }, 1)).toEqual([{ col: 0.5, row: 1, span: 2 }]);
  });

  it("today's spell stands over each column's sky: inside its column, its rainbow's feet over the horizon", () => {
    const skies = spellSkies();
    expect(skies).toHaveLength(WORLD.width / WORLD.col);
    const { scene } = SPELL_SKY;
    skies.forEach((sky, col) => {
      expect(sky.x).toBeGreaterThanOrEqual(col * WORLD.col);
      expect(sky.x + scene.width * sky.k).toBeLessThanOrEqual((col + 1) * WORLD.col);
      expect(sky.y).toBeGreaterThanOrEqual(0);
      // The rainbow's feet (scene y 210) on the far hills, above the horizon.
      expect(sky.y + 210 * sky.k).toBeLessThanOrEqual(WORLD.horizon);
    });
  });

  it('the sky got in the nest stands over each column, above the horizon and everything tapped', () => {
    const skies = skyItemSkies('sky-stars');
    expect(skies).toHaveLength(WORLD.width / WORLD.col);
    const { scene, lowest } = SKY_ITEM;
    // The sky drawings reach no lower than `lowest` (scene units), leaves and snow in motion included.
    expect(lowest).toBeLessThanOrEqual(scene.height);
    const taps: Box[] = [
      NEST_HIT,
      FRIENDS_BOOK.hit,
      ...Object.values(FEEDING_SPOTS).map((f) => f.hit),
      ...Object.values(THING_SPOTS),
      ...PLACES.flatMap((p) => {
        if (BED_TOP[p.id] === undefined) return [];
        const tools = bedTools(p.id);
        return [
          bedBox(p.id, GARDEN.maxColumns, true),
          { ...tools.can, ...CAN_BOX },
          { ...tools.basket, width: 80, height: 60 },
        ];
      }),
    ];
    const top = Math.min(...taps.map((b) => b.y), ...PLACES.map((p) => signBand(p.id)));
    skies.forEach((sky, col) => {
      expect(sky.across).toBe(false);
      expect(sky.kx).toBe(sky.ky);
      expect(sky.x).toBeGreaterThanOrEqual(col * WORLD.col);
      expect(sky.x + scene.width * sky.kx).toBeLessThanOrEqual((col + 1) * WORLD.col);
      expect(sky.y).toBeGreaterThanOrEqual(0);
      const bottom = sky.y + lowest * sky.ky;
      expect(bottom).toBeLessThanOrEqual(WORLD.horizon);
      expect(bottom).toBeLessThan(top);
    });
    // The aurora: one piece across the whole width (its bands, scene x -10 to 410), as high as the others.
    const [aurora, ...more] = skyItemSkies('sky-aurora');
    expect(more).toEqual([]);
    expect(aurora!.across).toBe(true);
    expect(aurora!.x - 10 * aurora!.kx).toBeCloseTo(0);
    expect(aurora!.x + 410 * aurora!.kx).toBeCloseTo(WORLD.width);
    expect(aurora!.y + lowest * aurora!.ky).toBeLessThan(top);
  });
});
