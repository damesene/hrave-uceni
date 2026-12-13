import { describe, expect, it } from 'vitest';
import {
  answerWeed,
  emptyGarden,
  giveFruit,
  harvest,
  harvestYield,
  markOwnGames,
  movePlant,
  normalizeGarden,
  plant,
  plotCount,
  removePlant,
  stage,
  syncGarden,
  water,
  wateringsLeft,
  withPlots,
  type GardenState,
} from './garden.js';
import { freshGames, daysBetween } from './games.js';
import { SEEDS } from './seeds.js';

const games = (n: number, from = 1) =>
  Array.from({ length: n }, (_, i) => ({ id: `g${from + i}` }));

/** A synced garden (the first sync notes nothing) with plants on the first plots. */
function garden(...seeds: string[]): GardenState {
  let g = syncGarden(emptyGarden('2'), []).state;
  seeds.forEach((s, i) => (g = plant(g, i, s)));
  return g;
}

describe('plots', () => {
  it('6 at the start, 6 more per completed album page, at most 24', () => {
    expect([0, 1, 2, 3, 4, 9].map(plotCount)).toEqual([6, 12, 18, 24, 24, 24]);
    expect(emptyGarden('2').plots).toHaveLength(6);
    expect(withPlots(emptyGarden('2'), 12).plots).toHaveLength(12);
    // Never shorter (a planted plot beyond the count stays).
    expect(withPlots(withPlots(emptyGarden('2'), 12), 6).plots).toHaveLength(12);
  });

  it('each grade has its area (grade 2 the meadow)', () => {
    expect(emptyGarden('2').area).toBe('meadow');
    expect(emptyGarden('3').area).toBe('pond');
    expect(emptyGarden('4').area).toBe('orchard');
  });

  it('plants only in a free open plot', () => {
    const g = garden('daisy');
    expect(plant(g, 0, 'tulip')).toBe(g);
    expect(plant(g, 6, 'tulip')).toBe(g);
    expect(plant(g, 1, 'nope')).toBe(g);
    expect(plant(g, 1, 'tulip').plots[1]).toMatchObject({ seed: 'tulip', growth: 0 });
  });
});

describe('growth', () => {
  it('a full can grows every plant a step: a flower blooms after 1, a bush 2, a tree 4', () => {
    let g = garden('daisy', 'rose', 'apple');
    expect(g.plots.slice(0, 3).map((p) => stage(p!))).toEqual(['seed', 'seed', 'seed']);
    const waterings: string[][] = [];
    for (let i = 0; i < 4; i++) {
      g = water(g, 5).state;
      waterings.push(g.plots.slice(0, 3).map((p) => stage(p!)));
    }
    expect(waterings).toEqual([
      ['grown', 'sprout', 'sprout'],
      ['grown', 'grown', 'sprout'],
      ['grown', 'grown', 'young'],
      ['grown', 'grown', 'grown'],
    ]);
    expect(wateringsLeft(g.plots[2]!)).toBe(0);
  });

  it('every answered question is a drop; the rest stays in the can', () => {
    const g = garden('daisy');
    const three = water(g, 3);
    expect(three.waterings).toBe(0);
    expect(three.state.water).toBe(3);
    expect(stage(three.state.plots[0]!)).toBe('seed');
    const more = water(three.state, 4);
    expect(more.waterings).toBe(1);
    expect(more.state.water).toBe(2);
    expect(stage(more.state.plots[0]!)).toBe('grown');
  });

  it('rain: each game played grows half a step, counted by games, not time', () => {
    let g = garden('apple');
    g = syncGarden(g, games(3)).state;
    expect(g.plots[0]!.growth).toBe(3);
    expect(wateringsLeft(g.plots[0]!)).toBe(2.5);
    // The same games again: nothing.
    expect(syncGarden(g, games(3)).rain).toBe(0);
    // A tree is grown after 8 games of rain, and never grows past grown.
    g = syncGarden(g, games(10)).state;
    expect(stage(g.plots[0]!)).toBe('grown');
    expect(g.plots[0]!.growth).toBe(8);
  });

  it('the first sync only notes the games already played', () => {
    const fresh = plant(emptyGarden('2'), 0, 'daisy');
    const r = syncGarden(fresh, games(7));
    expect(r.rain).toBe(0);
    expect(r.state.games).toBe(0);
    expect(r.state.seen).toHaveLength(7);
  });

  it('the garden’s own rounds are never rain', () => {
    let g = garden('apple');
    g = markOwnGames(g, ['own']);
    const r = syncGarden(g, [{ id: 'own' }, { id: 'g1' }]);
    expect(r.rain).toBe(1);
    expect(r.state.plots[0]!.growth).toBe(1);
  });
});

describe('weeds', () => {
  it('about every 4th game, at most 3, on known items not already weeds', () => {
    const items = ['en:cat:cs-en', 'math:3+4', 'en:dog:cs-en', 'math:5+5'];
    let g = garden();
    let r = syncGarden(g, games(3), items);
    expect(r.state.weeds).toEqual([]);
    r = syncGarden(r.state, games(4), items);
    expect(r.newWeeds).toBe(1);
    expect(r.state.weeds).toEqual([{ id: 'w1', item: 'en:cat:cs-en' }]);
    g = syncGarden(r.state, games(20), items).state;
    expect(g.weeds.map((w) => w.item)).toEqual(['en:cat:cs-en', 'math:3+4', 'en:dog:cs-en']);
  });

  it('no weed without a known item', () => {
    expect(syncGarden(garden(), games(8), []).state.weeds).toEqual([]);
  });

  it('a right answer pulls it, a wrong one leaves it, and plants never suffer', () => {
    let g = syncGarden(garden('daisy'), games(4), ['math:3+4']).state;
    const before = g.plots[0];
    expect(answerWeed(g, 'w1', false)).toBe(g);
    g = answerWeed(g, 'w1', true);
    expect(g.weeds).toEqual([]);
    expect(g.plots[0]).toEqual(before);
    // The next weed gets a new id.
    g = syncGarden(g, games(4, 5), ['math:3+4']).state;
    expect(g.weeds).toEqual([{ id: 'w2', item: 'math:3+4' }]);
  });
});

describe('fruit', () => {
  it('a grown fruit plant bears fruit every 5th game, at most 3 waiting', () => {
    let g = garden('apple', 'oak', 'daisy', 'raspberry');
    for (let i = 0; i < 4; i++) g = water(g, 5).state;
    g = syncGarden(g, games(4)).state;
    expect(g.plots.map((p) => p?.fruit ?? 0)).toEqual([0, 0, 0, 0, 0, 0]);
    g = syncGarden(g, games(5)).state;
    expect(g.plots[0]!.fruit).toBe(1);
    expect(g.plots[1]!.fruit).toBe(0);
    expect(g.plots[3]!.fruit).toBe(1);
    g = syncGarden(g, games(30)).state;
    expect(g.plots[0]!.fruit).toBe(3);
  });

  it('a tree watered since its last harvest gives one fruit more (a bush does not)', () => {
    let g = garden('apple', 'raspberry');
    for (let i = 0; i < 4; i++) g = water(g, 5).state;
    g = syncGarden(g, games(5)).state;
    expect(harvestYield(g.plots[0]!)).toBe(2);
    expect(harvestYield(g.plots[1]!)).toBe(1);
    g = harvest(harvest(g, 0), 1);
    expect(g.basket).toEqual({ apple: 2, raspberry: 1 });
    expect(g.plots[0]).toMatchObject({ fruit: 0, cared: false });
    // Not watered since: no bonus.
    g = syncGarden(g, games(5, 6)).state;
    expect(harvestYield(g.plots[0]!)).toBe(1);
    expect(harvest(g, 2)).toBe(g);
  });

  it('fruit goes to the owl one at a time', () => {
    let g: GardenState = { ...garden(), basket: { apple: 2 } };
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
    expect(removePlant(g, 4)).toBe(g);
    const moved = movePlant(g, 0, 5);
    expect(moved.plots[0]).toBeNull();
    expect(moved.plots[5]?.seed).toBe('daisy');
    const swapped = movePlant(g, 0, 1);
    expect(swapped.plots.slice(0, 2).map((p) => p?.seed)).toEqual(['oak', 'daisy']);
    expect(movePlant(g, 2, 3)).toBe(g);
    expect(movePlant(g, 0, 6)).toBe(g);
  });
});

describe('storage', () => {
  it('reads back what it wrote, and anything broken as the empty garden', () => {
    let g = syncGarden(garden('apple', 'daisy'), games(4), ['math:1+1']).state;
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
        weeds: [{ id: 'w7', item: 'math:1+1' }, { id: 'w7', item: 'math:2+2' }, 3],
        basket: { apple: -1, plum: 3, cherry: 2 },
      },
      '2',
    );
    expect(odd.plots).toHaveLength(6);
    expect(odd.plots[0]).toBeNull();
    expect(odd.plots[1]).toEqual({ seed: 'daisy', growth: 2, fruit: 0, cared: false });
    expect(odd.water).toBe(4);
    expect(odd.weeds).toEqual([{ id: 'w7', item: 'math:1+1' }]);
    expect(odd.nextWeed).toBe(8);
    expect(odd.basket).toEqual({ cherry: 2 });
  });
});

describe('seeds', () => {
  it('every seed has a name, a price kind and colours; some unlock by learning', () => {
    expect(new Set(SEEDS.map((s) => s.id)).size).toBe(SEEDS.length);
    for (const kind of ['flower', 'bush', 'tree'])
      expect(SEEDS.filter((s) => s.kind === kind).length).toBeGreaterThanOrEqual(3);
    expect(SEEDS.some((s) => s.unlock.kind !== 'none')).toBe(true);
    expect(SEEDS.some((s) => s.fruit)).toBe(true);
  });
});

describe('game counting', () => {
  it('counts each game once and keeps only the ids listed now', () => {
    expect(freshGames(null, games(2))).toEqual({ fresh: [], seen: ['g1', 'g2'] });
    const r = freshGames(['g1', 'old'], [{ id: 'g1' }, { id: 'g2' }, { id: 'g2' }]);
    expect(r.fresh).toEqual([{ id: 'g2' }]);
    expect(r.seen).toEqual(['g1', 'g2']);
  });

  it('counts local days across months and backwards', () => {
    expect(daysBetween('2026-12-30', '2027-01-02')).toBe(3);
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2);
    expect(daysBetween('2026-12-13', '2026-12-10')).toBe(-3);
  });
});
