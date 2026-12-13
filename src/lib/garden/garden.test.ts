import { describe, expect, it } from 'vitest';
import { GARDEN } from '../economy/numbers.js';
import {
  addColumn,
  basketRoom,
  cellsOf,
  emptyGarden,
  fits,
  fitsAnywhere,
  fromFirstGardens,
  fruitWaiting,
  harvest,
  harvestYield,
  movePlant,
  moveTarget,
  moveTargetAt,
  normalizeGarden,
  openArea,
  openAreas,
  openFirstArea,
  placeAt,
  plant,
  plantAt,
  pullWeed,
  sunshine,
  removePlant,
  stage,
  takeFromBasket,
  water,
  wateringsLeft,
  type GardenState,
  type Plant,
} from './garden.js';
import { AREA_IDS, AREAS, areaOfGrade, areaSeeds, getSeed, PRODUCE, SEEDS } from './seeds.js';
import { FEEDER_FOODS } from '../nest/feeder.js';
import { WISHES } from '../nest/wishes.js';

/** A garden with `area` open with `columns` columns. */
function bed(area = 'flowerbed' as const, columns = 1): GardenState {
  let g = openArea(emptyGarden(), area);
  for (let c = 1; c < columns; c++) g = addColumn(g, area);
  return g;
}
const sown = (g: GardenState, seed: string, col: number, row: number, area = 'flowerbed') =>
  plant(g, area, seed, col, row);
const only = (g: GardenState, area = 'flowerbed'): Plant[] => g.areas[area]!.plants;

describe('the data (one module: areas, plants, produce)', () => {
  it('every area has its grade, plants of each kind sold only there, and a name', () => {
    expect(AREA_IDS).toEqual(['flowerbed', 'meadow', 'pond', 'orchard']);
    expect(AREA_IDS.map((id) => AREAS[id].grade)).toEqual(['1', '2', '3', '4']);
    for (const id of AREA_IDS) {
      const seeds = areaSeeds(id);
      expect(new Set(seeds.map((s) => s.kind))).toEqual(new Set(['flower', 'bush', 'tree']));
      expect(areaOfGrade(AREAS[id].grade)).toBe(id);
    }
    expect(areaOfGrade('9')).toBeNull();
    expect(new Set(SEEDS.map((s) => s.id)).size).toBe(SEEDS.length);
  });

  it('every produce is borne by a plant sold somewhere, and the owner’s produce is there', () => {
    for (const id of ['carrot', 'hazelnut', 'sunflower-seeds'])
      expect(SEEDS.some((s) => s.produce === id && s.area)).toBe(true);
    for (const produce of Object.keys(PRODUCE))
      expect(SEEDS.some((s) => s.produce === produce)).toBe(true);
  });

  it('every wish and feeder food that takes produce names produce that exists', () => {
    const named = [
      ...WISHES.flatMap((w) => w.gift.produce ?? []),
      ...FEEDER_FOODS.flatMap((f) => f.produce ?? []),
    ];
    expect(named.length).toBeGreaterThan(5);
    for (const p of named) expect(Object.hasOwn(PRODUCE, p)).toBe(true);
    // Owner: ježek jablíčko, zajíc mrkev, veverka oříšek, sojka bobule, vrabec semínka.
    expect(named).toEqual(
      expect.arrayContaining(['apple', 'carrot', 'hazelnut', 'blueberry', 'sunflower-seeds']),
    );
  });
});

describe('the bed: 2 rows, columns, shapes', () => {
  it('a flower takes a cell, a bush a column, a tree 2 × 2', () => {
    expect(cellsOf({ seed: 'tulip', col: 2, row: 1 })).toEqual([[2, 1]]);
    expect(cellsOf({ seed: 'lavender', col: 1, row: 0 })).toEqual([
      [1, 0],
      [1, 1],
    ]);
    expect(cellsOf({ seed: 'cherry', col: 0, row: 0 })).toHaveLength(4);
    // A seed no longer known counts as one cell, so it never blocks the bed.
    expect(cellsOf({ seed: 'gone', col: 0, row: 1 })).toEqual([[0, 1]]);
  });

  it('a tree needs a free 2 × 2: never in one column, and not over a plant', () => {
    expect(fits(bed(), 'flowerbed', 'cherry', 0, 0)).toBe(false);
    expect(fitsAnywhere(bed(), 'flowerbed', 'cherry')).toBe(false);
    const two = bed('flowerbed', 2);
    expect(fits(two, 'flowerbed', 'cherry', 0, 0)).toBe(true);
    expect(fits(two, 'flowerbed', 'cherry', 0, 1)).toBe(false);
    const flowered = sown(two, 'tulip', 1, 1);
    expect(fitsAnywhere(flowered, 'flowerbed', 'cherry')).toBe(false);
    expect(fits(flowered, 'flowerbed', 'lavender', 0, 0)).toBe(true);
    expect(fits(flowered, 'flowerbed', 'lavender', 1, 0)).toBe(false);
  });

  it('tapping a cell finds the place covering it; null when the shape does not fit', () => {
    const two = bed('flowerbed', 2);
    expect(placeAt(two, 'flowerbed', 'cherry', 1, 1)).toEqual({ col: 0, row: 0 });
    expect(placeAt(two, 'flowerbed', 'lavender', 1, 1)).toEqual({ col: 1, row: 0 });
    expect(placeAt(two, 'flowerbed', 'tulip', 1, 1)).toEqual({ col: 1, row: 1 });
    expect(placeAt(bed(), 'flowerbed', 'cherry', 0, 1)).toBeNull();
    expect(placeAt(two, 'meadow', 'tulip', 0, 0)).toBeNull();
  });

  it('plants, moves and pulls out by any cell of the plant; plantAt finds it', () => {
    let g = sown(bed('flowerbed', 3), 'cherry', 0, 0);
    expect(plantAt(g.areas.flowerbed!, 1, 1)).toBe(0);
    expect(sown(g, 'tulip', 1, 0)).toBe(g);
    g = movePlant(g, 'flowerbed', 1, 1, 1, 0);
    expect(only(g)[0]).toMatchObject({ col: 1, row: 0 });
    expect(movePlant(g, 'flowerbed', 1, 0, 2, 0)).toBe(g);
    g = removePlant(g, 'flowerbed', 2, 1);
    expect(only(g)).toEqual([]);
  });

  describe('moving swaps what grows in the target block (a full bed too)', () => {
    /** The plants as "seed@col,row", sorted. */
    const at = (g: GardenState) =>
      only(g)
        .map((p) => `${p.seed}@${p.col},${p.row}`)
        .sort();
    const full = (...plants: [string, number, number][]) =>
      plants.reduce((g, [seed, c, r]) => sown(g, seed, c, r), bed('flowerbed', 4));

    it('flower and flower', () => {
      const g = full(['tulip', 0, 0], ['daisy', 1, 1]);
      expect(at(movePlant(g, 'flowerbed', 0, 0, 1, 1))).toEqual(['daisy@0,0', 'tulip@1,1']);
      // Onto an empty cell: a plain move.
      expect(at(movePlant(g, 'flowerbed', 0, 0, 3, 0))).toEqual(['daisy@1,1', 'tulip@3,0']);
    });

    it('a bush and the two flowers of a column (they keep their rows)', () => {
      const g = full(['lavender', 0, 0], ['tulip', 2, 0], ['daisy', 2, 1]);
      const swapped = movePlant(g, 'flowerbed', 0, 1, 2, 0);
      expect(at(swapped)).toEqual(['daisy@0,1', 'lavender@2,0', 'tulip@0,0']);
      // And back from a flower: it cannot take one cell of the bush.
      expect(moveTarget(swapped, 'flowerbed', 0, 0, 2, 0)).toEqual({ ok: false, reason: 'split' });
    });

    it('a tree and a block of bushes and flowers; a tree one column over', () => {
      const g = full(['cherry', 0, 0], ['lavender', 2, 0], ['tulip', 3, 1]);
      expect(at(movePlant(g, 'flowerbed', 1, 1, 2, 0))).toEqual([
        'cherry@2,0',
        'lavender@0,0',
        'tulip@1,1',
      ]);
      // One column over: the column it steps onto goes to the one it leaves.
      expect(at(movePlant(g, 'flowerbed', 0, 0, 1, 0))).toEqual([
        'cherry@1,0',
        'lavender@0,0',
        'tulip@3,1',
      ]);
    });

    it('refuses a block crossing a plant, outside the bed, or where it stands', () => {
      const g = full(['cherry', 0, 0], ['cherry', 2, 0]);
      // A flower cannot take a cell of a tree.
      const f = sown(bed('flowerbed', 5), 'cherry', 0, 0);
      const flower = sown(f, 'tulip', 4, 0);
      expect(moveTarget(flower, 'flowerbed', 4, 0, 1, 1)).toEqual({ ok: false, reason: 'split' });
      // A tree's 2 × 2 over half of another tree.
      const three = sown(sown(bed('flowerbed', 5), 'cherry', 0, 0), 'cherry', 3, 0);
      expect(moveTarget(three, 'flowerbed', 0, 0, 2, 0)).toEqual({ ok: false, reason: 'split' });
      // Two whole trees swap.
      expect(at(movePlant(g, 'flowerbed', 0, 0, 2, 0))).toEqual(['cherry@0,0', 'cherry@2,0']);
      expect(movePlant(g, 'flowerbed', 0, 0, 3, 0)).toBe(g);
      expect(moveTarget(g, 'flowerbed', 0, 0, 3, 0)).toEqual({ ok: false, reason: 'outside' });
      expect(moveTarget(g, 'flowerbed', 1, 1, 0, 0)).toEqual({ ok: false, reason: 'here' });
      expect(moveTarget(bed(), 'flowerbed', 0, 0, 0, 1)).toEqual({ ok: false, reason: 'none' });
      // Every move keeps the bed whole: no two plants on a cell.
      for (const [tc, tr] of [
        [1, 0],
        [2, 0],
        [3, 1],
      ] as const) {
        const moved = movePlant(
          full(['lavender', 0, 0], ['tulip', 1, 0], ['daisy', 3, 1]),
          'flowerbed',
          1,
          0,
          tc,
          tr,
        );
        const cells = only(moved).flatMap((p) => cellsOf(p).map(([c, r]) => `${c},${r}`));
        expect(new Set(cells).size).toBe(cells.length);
      }
    });

    it('a tap finds the block covering the tapped cell, or says why not', () => {
      const g = full(['lavender', 0, 0], ['cherry', 2, 0]);
      expect(moveTargetAt(g, 'flowerbed', 0, 0, 1, 1)).toEqual({ ok: true, col: 1, row: 0 });
      expect(moveTargetAt(g, 'flowerbed', 0, 0, 3, 1)).toEqual({ ok: false, reason: 'split' });
      expect(moveTargetAt(g, 'flowerbed', 2, 0, 0, 1)).toEqual({ ok: true, col: 0, row: 0 });
    });
  });

  it('columns grow one at a time up to 6; areas open once, the first with a game', () => {
    let g = bed();
    for (let i = 0; i < 10; i++) g = addColumn(g, 'flowerbed');
    expect(g.areas.flowerbed!.columns).toBe(GARDEN.maxColumns);
    expect(addColumn(g, 'meadow')).toBe(g);
    expect(openFirstArea(emptyGarden(), '2').areas).toEqual({
      meadow: { columns: GARDEN.startColumns, plants: [] },
    });
    expect(openFirstArea(g, '2')).toBe(g);
    expect(openFirstArea(emptyGarden(), '9')).toEqual(emptyGarden());
    expect(openAreas(openArea(g, 'meadow'))).toEqual(['flowerbed', 'meadow']);
  });
});

describe('growing, weeds and produce (by games, never by time)', () => {
  it('sunshine grows every area half a step; a full can a step; a flower after 1, a tree after 4', () => {
    let g = sown(sown(bed('flowerbed', 3), 'tulip', 0, 0), 'cherry', 1, 0);
    g = openArea(g, 'meadow');
    g = plant(g, 'meadow', 'poppy', 0, 0);
    g = sunshine(g);
    expect(stage(only(g)[0])).toBe('sprout');
    expect(stage(only(g, 'meadow')[0])).toBe('sprout');
    g = sunshine(g);
    expect(stage(only(g)[0])).toBe('grown');
    expect(wateringsLeft(only(g)[1])).toBe(3);
    const watered = water(g, 7);
    expect(watered).toMatchObject({ waterings: 1, state: { water: 2 } });
    expect(only(watered.state)[1]).toMatchObject({ growth: 4, cared: true });
  });

  it('a weed every 4th game (at most 3), produce every 5th on a grown plant', () => {
    let g = sown(sown(bed('flowerbed', 3), 'carrot', 0, 0), 'cherry', 1, 0);
    for (let i = 0; i < 40; i++) g = sunshine(g);
    expect(g.weeds).toBe(GARDEN.maxWeeds);
    expect(pullWeed(g).weeds).toBe(GARDEN.maxWeeds - 1);
    expect(only(g).map((p) => p.produce)).toEqual([GARDEN.maxFruit, GARDEN.maxFruit]);
    // A cared-for tree gives one more.
    g = water(g, GARDEN.canSize).state;
    expect(harvestYield(only(g)[1])).toBe(GARDEN.maxFruit + 1);
    expect(fruitWaiting(g)).toBe(2 * GARDEN.maxFruit + 1);
  });

  it('the basket: at most 10 of a kind, the rest stays on the plant; taking is one at a time', () => {
    let g = sown(bed('flowerbed', 2), 'cherry', 0, 0);
    g.areas.flowerbed!.plants[0] = { ...only(g)[0], growth: 8, produce: 3, cared: true };
    g.basket = { cherry: 8 };
    g = harvest(g, 'flowerbed', 1, 1);
    expect(g.basket.cherry).toBe(GARDEN.basketMax);
    expect(only(g)[0]).toMatchObject({ produce: 1, cared: true });
    expect(basketRoom(g, 'cherry')).toBe(0);
    expect(harvest(g, 'flowerbed', 0, 0)).toBe(g);
    g = takeFromBasket(takeFromBasket(g, 'cherry'), 'cherry');
    expect(g.basket.cherry).toBe(8);
    expect(takeFromBasket(g, 'carrot')).toBe(g);
  });
});

describe('never take away (normalizeGarden adapts any stored garden)', () => {
  it('keeps plants past the columns, unknown seeds and areas, a fuller basket', () => {
    const stored = {
      version: 2,
      areas: {
        flowerbed: {
          columns: 2,
          plants: [
            { seed: 'cherry', col: 0, row: 0, growth: 3, produce: 0, cared: false },
            // Past the columns (as if the most were lowered): it stays, the bed widens.
            { seed: 'tulip', col: 7, row: 1, growth: 2, produce: 0, cared: false },
            // A seed the data no longer has: it stays where it is.
            { seed: 'mandrake', col: 2, row: 0, growth: 1, produce: 0, cared: true },
          ],
        },
        // An area no longer listed.
        volcano: { columns: 3, plants: [] },
      },
      water: 2,
      games: 12,
      weeds: 1,
      basket: { cherry: 14, stardust: 2 },
    };
    const g = normalizeGarden(stored);
    expect(g.areas.flowerbed!.plants).toHaveLength(3);
    expect(g.areas.flowerbed!.columns).toBe(8);
    expect(g.areas.volcano).toEqual({ columns: 3, plants: [] });
    expect(g.basket).toEqual({ cherry: 14, stardust: 2 });
    expect(g).toMatchObject({ water: 2, games: 12, weeds: 1 });
    // Read again, the same: nothing is lost on the way.
    expect(normalizeGarden(JSON.parse(JSON.stringify(g)))).toEqual(g);
    // A plant whose seed is gone grows as a flower and can be pulled out, never sown again.
    expect(stage(g.areas.flowerbed!.plants[2])).toBe('sprout');
  });

  it('drops only what cannot be read; anything else is the empty garden', () => {
    expect(normalizeGarden(null)).toEqual(emptyGarden());
    expect(normalizeGarden({ version: 3 })).toEqual(emptyGarden());
    const g = normalizeGarden({
      version: 2,
      areas: { flowerbed: { columns: 'two', plants: [null, { seed: 7 }, { seed: 'tulip' }] } },
      basket: { cherry: -1 },
    });
    expect(g.areas.flowerbed).toEqual({
      columns: 1,
      plants: [{ seed: 'tulip', col: 0, row: 0, growth: 0, produce: 0, cared: false }],
    });
    expect(g.basket).toEqual({});
  });

  it('moves the first gardens (one per grade, plots in a row) over without losing a plant', () => {
    const first = {
      '1': {
        version: 1,
        area: 'meadow',
        plots: [
          { seed: 'daisy', growth: 2, fruit: 0, cared: false },
          null,
          { seed: 'apple', growth: 8, fruit: 2, cared: true },
          { seed: 'rose', growth: 1, fruit: 0, cared: false },
          { seed: 'tulip', growth: 0, fruit: 0, cared: false },
          null,
        ],
        water: 3,
        games: 9,
        weeds: 2,
        basket: { apple: 1 },
      },
      '2': {
        version: 1,
        area: 'meadow',
        plots: [{ seed: 'raspberry', growth: 4, fruit: 1, cared: false }],
        water: 1,
        games: 4,
        weeds: 0,
        basket: { apple: 2, cherry: 1 },
      },
    };
    const g = fromFirstGardens(first);
    expect(g.areas.flowerbed!.plants.map((p) => p.seed)).toEqual([
      'daisy',
      'apple',
      'rose',
      'tulip',
    ]);
    expect(g.areas.flowerbed!.plants[1]).toMatchObject({ growth: 8, produce: 2, cared: true });
    expect(g.areas.meadow!.plants.map((p) => p.seed)).toEqual(['raspberry']);
    // No two plants on one cell, every plant inside its bed.
    for (const area of Object.values(g.areas)) {
      const cells = area.plants.flatMap((p) => cellsOf(p).map(([c, r]) => `${c},${r}`));
      expect(new Set(cells).size).toBe(cells.length);
      for (const p of area.plants)
        for (const [c, r] of cellsOf(p)) {
          expect(c).toBeLessThan(area.columns);
          expect(r).toBeLessThan(GARDEN.rows);
        }
    }
    expect(g).toMatchObject({ water: 3, games: 9, weeds: 2, basket: { apple: 3, cherry: 1 } });
    // Then read as any garden is.
    expect(normalizeGarden(JSON.parse(JSON.stringify(g)))).toEqual(g);
  });

  it('a seed that changed area or is no longer sold keeps growing where it is', () => {
    expect(getSeed('rose')?.area).toBeNull();
    let g = bed('flowerbed', 2);
    g.areas.flowerbed!.plants.push({
      seed: 'rose',
      col: 0,
      row: 0,
      growth: 0,
      produce: 0,
      cared: false,
    });
    g = sunshine(sunshine(g));
    expect(only(g)[0].growth).toBe(2);
  });
});
