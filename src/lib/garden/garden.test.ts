import { describe, expect, it } from 'vitest';
import { GARDEN, SEED_PRICE, SEED_UNLOCKS } from '../economy/numbers.js';
import {
  emptyGarden,
  fruitWaiting,
  giveFruit,
  harvest,
  harvestYield,
  movePlant,
  normalizeGarden,
  plant,
  plotCount,
  pullWeed,
  rain,
  removePlant,
  stage,
  water,
  wateringsLeft,
  withPlots,
  type GardenState,
} from './garden.js';
import { areaOf, getSeed, SEEDS } from './seeds.js';

/** A garden with plants on the first plots. */
function garden(...seeds: string[]): GardenState {
  let g = emptyGarden('2');
  seeds.forEach((s, i) => (g = plant(g, i, s)));
  return g;
}

/** `n` games of rain. */
function rained(g: GardenState, n: number): GardenState {
  for (let i = 0; i < n; i++) g = rain(g);
  return g;
}

describe('plots', () => {
  it('6 at the start, 6 more per 10 album stickers, at most 24', () => {
    expect(plotCount(0)).toBe(6);
    expect(plotCount(9)).toBe(6);
    expect(plotCount(10)).toBe(12);
    expect(plotCount(25)).toBe(18);
    expect(plotCount(500)).toBe(GARDEN.maxPlots);
    expect(withPlots(emptyGarden('1'), 12).plots).toHaveLength(12);
    // Never fewer than once opened.
    const twelve = withPlots(emptyGarden('1'), 12);
    expect(withPlots(twelve, 6)).toBe(twelve);
  });

  it('each grade has its area (grade 2 the meadow)', () => {
    expect(emptyGarden('2').area).toBe('meadow');
    expect(areaOf('3')).toBe('pond');
    expect(areaOf('4')).toBe('orchard');
  });

  it('plants only in a free open plot', () => {
    const g = plant(emptyGarden('2'), 0, 'daisy');
    expect(g.plots[0]).toEqual({ seed: 'daisy', growth: 0, fruit: 0, cared: false });
    expect(plant(g, 0, 'tulip')).toBe(g);
    expect(plant(g, 6, 'tulip')).toBe(g);
    expect(plant(g, 1, 'cactus')).toBe(g);
  });
});

describe('growth', () => {
  it('a full can grows every plant a step: a flower blooms after 1, a bush 2, a tree 4', () => {
    let g = garden('daisy', 'rose', 'oak');
    g = water(g, GARDEN.canSize).state;
    expect(g.plots.slice(0, 3).map((p) => stage(p!))).toEqual(['grown', 'sprout', 'sprout']);
    g = water(g, GARDEN.canSize).state;
    expect(g.plots.slice(0, 3).map((p) => stage(p!))).toEqual(['grown', 'grown', 'sprout']);
    expect(wateringsLeft(g.plots[2]!)).toBe(2);
    g = water(g, 2 * GARDEN.canSize).state;
    expect(stage(g.plots[2]!)).toBe('grown');
  });

  it('every answered question is a drop; the rest stays in the can', () => {
    const one = water(garden('oak'), 3);
    expect(one).toMatchObject({ waterings: 0, state: { water: 3 } });
    const two = water(one.state, 4);
    expect(two).toMatchObject({ waterings: 1, state: { water: 2 } });
    expect(two.state.plots[0]).toMatchObject({ growth: 2, cared: true });
  });

  it('rain: each game played grows half a step', () => {
    const g = rained(garden('daisy'), 1);
    expect(g.plots[0]!.growth).toBe(1);
    expect(stage(g.plots[0]!)).toBe('sprout');
    expect(stage(rained(g, 1).plots[0]!)).toBe('grown');
    expect(rained(g, 1).games).toBe(2);
  });
});

describe('weeds', () => {
  it('every 4th game, at most 3', () => {
    expect(rained(emptyGarden('2'), 3).weeds).toBe(0);
    expect(rained(emptyGarden('2'), 4).weeds).toBe(1);
    expect(rained(emptyGarden('2'), 40).weeds).toBe(GARDEN.maxWeeds);
  });

  it('a right answer pulls one; plants never suffer', () => {
    const g = rained(garden('daisy'), 8);
    expect(g.weeds).toBe(2);
    expect(stage(g.plots[0]!)).toBe('grown');
    expect(pullWeed(g).weeds).toBe(1);
    expect(pullWeed(emptyGarden('2'))).toEqual(emptyGarden('2'));
  });
});

describe('fruit', () => {
  it('a grown fruit plant bears fruit every 5th game, at most 3 waiting', () => {
    let g = water(garden('apple', 'oak'), 4 * GARDEN.canSize).state;
    g = rained(g, 5);
    expect(g.plots[0]!.fruit).toBe(1);
    expect(g.plots[1]!.fruit).toBe(0);
    g = rained(g, 50);
    expect(g.plots[0]!.fruit).toBe(GARDEN.maxFruit);
    expect(fruitWaiting(g)).toBe(GARDEN.maxFruit + 1);
  });

  it('a tree watered since its last harvest gives one fruit more (a bush does not)', () => {
    let g = water(garden('apple', 'raspberry'), 4 * GARDEN.canSize).state;
    g = rained(g, 5);
    expect(harvestYield(g.plots[0]!)).toBe(2);
    expect(harvestYield(g.plots[1]!)).toBe(1);
    g = harvest(harvest(g, 0), 1);
    expect(g.basket).toEqual({ apple: 2, raspberry: 1 });
    expect(g.plots[0]).toMatchObject({ fruit: 0, cared: false });
    expect(harvest(g, 0)).toBe(g);
  });

  it('fruit goes to the owl one at a time', () => {
    let g: GardenState = { ...emptyGarden('2'), basket: { apple: 2 } };
    g = giveFruit(g, 'apple');
    expect(g.basket).toEqual({ apple: 1 });
    g = giveFruit(g, 'apple');
    expect(g.basket).toEqual({});
    expect(giveFruit(g, 'apple')).toBe(g);
  });
});

describe('removing and moving', () => {
  it('removing empties the plot (the seed is gone); moving is free and swaps', () => {
    const g = garden('daisy', 'oak');
    expect(removePlant(g, 0).plots[0]).toBeNull();
    expect(removePlant(g, 3)).toBe(g);
    const moved = movePlant(g, 0, 4);
    expect(moved.plots[0]).toBeNull();
    expect(moved.plots[4]?.seed).toBe('daisy');
    const swapped = movePlant(g, 0, 1);
    expect(swapped.plots.slice(0, 2).map((p) => p?.seed)).toEqual(['oak', 'daisy']);
    expect(movePlant(g, 3, 0)).toBe(g);
    expect(movePlant(g, 0, 99)).toBe(g);
  });
});

describe('storage', () => {
  it('reads back what it wrote, and anything broken as the empty garden', () => {
    let g = rained(garden('apple', 'daisy'), 4);
    g = water(g, 3).state;
    g = { ...g, basket: { apple: 2 } };
    expect(normalizeGarden(JSON.parse(JSON.stringify(g)), '2')).toEqual(g);
    expect(normalizeGarden(null, '2')).toEqual(emptyGarden('2'));
    expect(normalizeGarden({ version: 2 }, '2')).toEqual(emptyGarden('2'));
    const odd = normalizeGarden(
      {
        version: 1,
        plots: [{ seed: 'cactus' }, { seed: 'daisy', growth: 99, fruit: 5 }],
        water: 40,
        weeds: 9,
        basket: { apple: -1, plum: 3, cherry: 2, __proto__: 1 },
      },
      '2',
    );
    expect(odd.plots).toHaveLength(6);
    expect(odd.plots[0]).toBeNull();
    expect(odd.plots[1]).toEqual({ seed: 'daisy', growth: 2, fruit: 0, cared: false });
    expect(odd.water).toBe(4);
    expect(odd.weeds).toBe(GARDEN.maxWeeds);
    expect(odd.basket).toEqual({ cherry: 2 });
  });
});

describe('seeds', () => {
  it('every seed has a name, a price by kind and colours; some unlock by learning', () => {
    expect(new Set(SEEDS.map((s) => s.id)).size).toBe(SEEDS.length);
    for (const kind of ['flower', 'bush', 'tree'] as const) {
      expect(SEEDS.filter((s) => s.kind === kind).length).toBeGreaterThanOrEqual(3);
      expect(SEED_PRICE[kind]).toBeGreaterThan(0);
    }
    expect(SEEDS.some((s) => s.unlock.kind !== 'none')).toBe(true);
    expect(SEEDS.some((s) => s.fruit)).toBe(true);
    // Every unlock in numbers.ts names a seed.
    for (const id of Object.keys(SEED_UNLOCKS)) expect(getSeed(id)).toBeDefined();
  });
});
