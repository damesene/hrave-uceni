import { describe, expect, it } from 'vitest';
import { GRADE_IDS } from '../curriculum/index.js';
import { HIVE_PRODUCE, THINGS } from '../world/things.js';
import { OWL_MEALS } from '../nest/food.js';
import { GARDEN } from '../economy/numbers.js';
import {
  addColumn,
  cellKey,
  parseCellKey,
  MOVE_TEXT,
  basketRoom,
  cellsOf,
  emptyGarden,
  fits,
  fitsAnywhere,
  fruitWaiting,
  harvest,
  harvestYield,
  pickedWhole,
  gamesToFruit,
  movePlant,
  moveTarget,
  moveTargetAt,
  moveSpots,
  kindsAt,
  normalizeGarden,
  openArea,
  openAreas,
  openFirstArea,
  placeAt,
  plant,
  plantAt,
  pullWeed,
  nextWeedSpot,
  weeded,
  canSow,
  sunshine,
  removePlant,
  stage,
  takeFromBasket,
  water,
  dropsLeft,
  pour,
  canPour,
  type GardenState,
  type Plant,
} from './garden.js';
import {
  AREA_IDS,
  FIRST_AREA,
  columnAlbumGrade,
  AREAS,
  areaOfGrade,
  areaSeeds,
  cellsText,
  fitsText,
  PRODUCE,
  SEEDS,
  shapeText,
} from './seeds.js';
import { FOODS } from '../nest/animals.js';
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
const at0 = (area: string, col: number, row: number) => ({ area, col, row });

describe('the data (one module: areas, plants, produce)', () => {
  it('every area has its grade, plants of each kind sold only there, and a name', () => {
    expect(AREA_IDS).toEqual(['flowerbed', 'meadow']);
    expect(AREA_IDS.map((id) => AREAS[id].grade)).toEqual(['1', '2']);
    for (const id of AREA_IDS) {
      const seeds = areaSeeds(id);
      expect(new Set(seeds.map((s) => s.kind))).toEqual(new Set(['flower', 'bush', 'tree']));
      expect(areaOfGrade(AREAS[id].grade)).toBe(id);
    }
    expect(areaOfGrade('9')).toBeNull();
    // The first area's columns count the album of the grade played, any other its own grade's.
    expect(columnAlbumGrade('flowerbed', '2')).toBe('2');
    expect(columnAlbumGrade('flowerbed', '1')).toBe('1');
    expect(columnAlbumGrade('meadow', '1')).toBe('2');
    expect(new Set(SEEDS.map((s) => s.id)).size).toBe(SEEDS.length);
  });

  it('every produce is borne by a plant sold somewhere (honey: the beehive), and the owner’s produce is there', () => {
    for (const id of ['carrot', 'hazelnut', 'sunflower-seeds'])
      expect(SEEDS.some((s) => s.produce === id)).toBe(true);
    for (const produce of Object.keys(PRODUCE))
      expect(produce === HIVE_PRODUCE || SEEDS.some((s) => s.produce === produce), produce).toBe(
        true,
      );
    expect(SEEDS.some((s) => s.produce === HIVE_PRODUCE)).toBe(false);
  });

  it('every food is grown in an area some grade opens: feeding places, wishes, the owl (honey: the beehive)', () => {
    // Owner, 2026-12-14: food is only grown, never bought. The first area opens in any grade.
    const open = new Set<string>([FIRST_AREA, ...GRADE_IDS.flatMap((g) => areaOfGrade(g) ?? [])]);
    const growable = (p: string) =>
      SEEDS.some((s) => s.produce === p && open.has(s.area)) ||
      (p === HIVE_PRODUCE && !!THINGS.beehive.needs && open.has(THINGS.beehive.needs));
    const eaten = [
      ...FOODS.flatMap((f) => f.produce.map((p) => [`food ${f.id}`, p] as const)),
      ...WISHES.flatMap((w) => w.gift.produce.map((p) => [`wish ${w.id}`, p] as const)),
      ...Object.keys(OWL_MEALS).map((p) => ['the owl', p] as const),
    ];
    expect(eaten.length).toBeGreaterThan(20);
    for (const [who, p] of eaten) expect(growable(p), `${who}: ${p}`).toBe(true);
    expect(open).toEqual(new Set(['flowerbed', 'meadow']));
  });
});

describe('the bed: 2 rows, columns, shapes', () => {
  it('a flower takes a cell, a bush a column, a tree 2 × 2', () => {
    expect(cellsOf({ seed: 'lettuce', col: 2, row: 1 })).toEqual([[2, 1]]);
    expect(cellsOf({ seed: 'currant', col: 1, row: 0 })).toEqual([
      [1, 0],
      [1, 1],
    ]);
    expect(cellsOf({ seed: 'apple', col: 0, row: 0 })).toHaveLength(4);
    // A seed no longer known counts as one cell, so it never blocks the bed.
    expect(cellsOf({ seed: 'gone', col: 0, row: 1 })).toEqual([[0, 1]]);
  });

  it('a tree needs a free 2 × 2: never in one column, and not over a plant', () => {
    expect(fits(bed(), 'flowerbed', 'apple', 0, 0)).toBe(false);
    expect(fitsAnywhere(bed(), 'flowerbed', 'apple')).toBe(false);
    const two = bed('flowerbed', 2);
    expect(fits(two, 'flowerbed', 'apple', 0, 0)).toBe(true);
    expect(fits(two, 'flowerbed', 'apple', 0, 1)).toBe(false);
    const flowered = sown(two, 'lettuce', 1, 1);
    expect(fitsAnywhere(flowered, 'flowerbed', 'apple')).toBe(false);
    expect(fits(flowered, 'flowerbed', 'currant', 0, 0)).toBe(true);
    expect(fits(flowered, 'flowerbed', 'currant', 1, 0)).toBe(false);
  });

  it('tapping a cell finds the place covering it; null when the shape does not fit', () => {
    const two = bed('flowerbed', 2);
    expect(placeAt(two, 'flowerbed', 'apple', 1, 1)).toEqual({ col: 0, row: 0 });
    expect(placeAt(two, 'flowerbed', 'currant', 1, 1)).toEqual({ col: 1, row: 0 });
    expect(placeAt(two, 'flowerbed', 'lettuce', 1, 1)).toEqual({ col: 1, row: 1 });
    expect(placeAt(bed(), 'flowerbed', 'apple', 0, 1)).toBeNull();
    expect(placeAt(two, 'meadow', 'lettuce', 0, 0)).toBeNull();
  });

  it('says in words how many cells a plant takes and what fits at a tapped cell', () => {
    expect(['flower', 'bush', 'tree'].map((k) => cellsText(k as 'flower'))).toEqual([
      '1 políčko',
      '2 políčka',
      '4 políčka',
    ]);
    expect(shapeText('flower')).toBe('1 políčko');
    expect(shapeText('bush')).toBe('2 políčka · celý sloupeček');
    expect(shapeText('tree')).toBe('4 políčka · 2 × 2');
    // A size, the largest that fits, never a plant's kind.
    expect(fitsText(['flower'])).toBe('1 políčko');
    expect(fitsText(['bush', 'flower'])).toBe('2 políčka · celý sloupeček');
    expect(fitsText(['tree', 'flower', 'bush'])).toBe('4 políčka · 2 × 2');
    expect(fitsText([])).toBeNull();
    const two = sown(bed('flowerbed', 3), 'lettuce', 0, 0);
    expect(kindsAt(two, 'flowerbed', 0, 1)).toEqual(['flower']);
    expect(kindsAt(two, 'flowerbed', 1, 1)).toEqual(['flower', 'bush', 'tree']);
    expect(kindsAt(sown(two, 'lettuce', 2, 0), 'flowerbed', 1, 1)).toEqual(['flower', 'bush']);
    expect(kindsAt(two, 'nowhere', 1, 1)).toEqual([]);
  });

  it('plants, moves and pulls out by any cell of the plant; plantAt finds it', () => {
    let g = sown(bed('flowerbed', 3), 'apple', 0, 0);
    expect(plantAt(g.areas.flowerbed!, 1, 1)).toBe(0);
    expect(sown(g, 'lettuce', 1, 0)).toBe(g);
    g = movePlant(g, 'flowerbed', 1, 1, 1, 0);
    expect(only(g)[0]).toMatchObject({ col: 1, row: 0 });
    expect(movePlant(g, 'flowerbed', 1, 0, 2, 0)).toBe(g);
    g = removePlant(g, 'flowerbed', 2, 1);
    expect(only(g)).toEqual([]);
  });

  describe('moving: a swap when there is one, else the others make room', () => {
    /** The plants as "seed@col,row", sorted. */
    const at = (g: GardenState) =>
      only(g)
        .map((p) => `${p.seed}@${p.col},${p.row}`)
        .sort();
    const full = (columns: number, ...plants: [string, number, number][]) =>
      plants.reduce((g, [seed, c, r]) => sown(g, seed, c, r), bed('flowerbed', columns));

    it('flower and flower', () => {
      const g = full(4, ['lettuce', 0, 0], ['strawberry', 1, 1]);
      expect(at(movePlant(g, 'flowerbed', 0, 0, 1, 1))).toEqual(['lettuce@1,1', 'strawberry@0,0']);
      // Onto an empty cell: a plain move.
      expect(at(movePlant(g, 'flowerbed', 0, 0, 3, 0))).toEqual(['lettuce@3,0', 'strawberry@1,1']);
    });

    it('a swap wins even where another place is nearer', () => {
      // The strawberry could step to (1, 0), one cell; the swap sends it to (0, 0).
      const g = full(2, ['lettuce', 0, 0], ['strawberry', 1, 1]);
      const done = moveTarget(g, 'flowerbed', 0, 0, 1, 1);
      expect(done).toEqual({
        ok: true,
        moves: [
          { index: 0, col: 1, row: 1 },
          { index: 1, col: 0, row: 0 },
        ],
      });
    });

    it('a bush and the two flowers of a column (they keep their rows)', () => {
      const g = full(4, ['currant', 0, 0], ['lettuce', 2, 0], ['strawberry', 2, 1]);
      const swapped = movePlant(g, 'flowerbed', 0, 1, 2, 0);
      expect(at(swapped)).toEqual(['currant@2,0', 'lettuce@0,0', 'strawberry@0,1']);
      // And back from a flower onto one cell of the bush: the bush steps to the nearest free column.
      expect(at(movePlant(swapped, 'flowerbed', 0, 0, 2, 0))).toEqual([
        'currant@1,0',
        'lettuce@2,0',
        'strawberry@0,1',
      ]);
    });

    it('a flower onto a bush: the bush and a flower in its way shift (the owner’s example)', () => {
      const g = full(2, ['lettuce', 0, 0], ['carrot', 0, 1], ['currant', 1, 0]);
      const done = moveTarget(g, 'flowerbed', 0, 0, 1, 0);
      expect(done).toEqual({
        ok: true,
        moves: [
          { index: 0, col: 1, row: 0 },
          { index: 1, col: 1, row: 1 },
          { index: 2, col: 0, row: 0 },
        ],
      });
      expect(at(movePlant(g, 'flowerbed', 0, 0, 1, 0))).toEqual([
        'carrot@1,1',
        'currant@0,0',
        'lettuce@1,0',
      ]);
    });

    it('a tree and a block of bushes and flowers; a tree one column over', () => {
      const g = full(4, ['apple', 0, 0], ['currant', 2, 0], ['lettuce', 3, 1]);
      expect(at(movePlant(g, 'flowerbed', 1, 1, 2, 0))).toEqual([
        'apple@2,0',
        'currant@0,0',
        'lettuce@1,1',
      ]);
      // One column over: the column it steps onto goes to the one it leaves.
      expect(at(movePlant(g, 'flowerbed', 0, 0, 1, 0))).toEqual([
        'apple@1,0',
        'currant@0,0',
        'lettuce@3,1',
      ]);
    });

    it('a tree over half of another tree: two plants shift, the fewest that must', () => {
      const g = full(6, ['apple', 0, 0], ['apple', 2, 0], ['lettuce', 4, 0], ['strawberry', 5, 1]);
      expect(moveTarget(g, 'flowerbed', 0, 0, 1, 0)).toEqual({
        ok: true,
        moves: [
          { index: 0, col: 1, row: 0 },
          { index: 1, col: 3, row: 0 },
          { index: 2, col: 5, row: 0 },
        ],
      });
      // A flower onto a cell of a tree: the tree steps aside.
      const flower = full(5, ['apple', 0, 0], ['lettuce', 4, 0]);
      expect(at(movePlant(flower, 'flowerbed', 4, 0, 1, 1))).toEqual(['apple@2,0', 'lettuce@1,1']);
    });

    it('refuses only outside the bed, where it stands, or when the others would not fit', () => {
      const g = full(4, ['apple', 0, 0], ['apple', 2, 0]);
      // Two whole trees swap.
      expect(at(movePlant(g, 'flowerbed', 0, 0, 2, 0))).toEqual(['apple@0,0', 'apple@2,0']);
      expect(movePlant(g, 'flowerbed', 0, 0, 3, 0)).toBe(g);
      expect(moveTarget(g, 'flowerbed', 0, 0, 3, 0)).toEqual({ ok: false, reason: 'outside' });
      expect(moveTarget(g, 'flowerbed', 0, 0, 1, 0)).toEqual({ ok: false, reason: 'room' });
      expect(moveTarget(g, 'flowerbed', 1, 1, 0, 0)).toEqual({ ok: false, reason: 'here' });
      expect(moveTarget(bed(), 'flowerbed', 0, 0, 0, 1)).toEqual({ ok: false, reason: 'none' });
      // A flower in the middle column leaves no two free columns for the tree.
      const three = full(3, ['apple', 0, 0], ['lettuce', 2, 0]);
      expect(moveTarget(three, 'flowerbed', 2, 0, 1, 0)).toEqual({ ok: false, reason: 'room' });
      expect(movePlant(three, 'flowerbed', 2, 0, 1, 0)).toBe(three);
      // Nothing changes on a refusal: no plant is ever pulled out.
      expect(only(movePlant(three, 'flowerbed', 2, 0, 1, 1))).toHaveLength(2);
    });

    it('a tap finds the block covering the tapped cell, or says why not', () => {
      const g = full(4, ['currant', 0, 0], ['apple', 2, 0]);
      expect(moveTargetAt(g, 'flowerbed', 0, 0, 1, 1)).toMatchObject({ ok: true, col: 1, row: 0 });
      // A bush onto a column of the tree: the tree steps one column left.
      expect(moveTargetAt(g, 'flowerbed', 0, 0, 3, 1)).toEqual({
        ok: true,
        col: 3,
        row: 0,
        moves: [
          { index: 0, col: 3, row: 0 },
          { index: 1, col: 1, row: 0 },
        ],
      });
      expect(moveTargetAt(g, 'flowerbed', 2, 0, 0, 1)).toMatchObject({ ok: true, col: 0, row: 0 });
      const three = full(3, ['apple', 0, 0], ['lettuce', 2, 0]);
      expect(moveTargetAt(three, 'flowerbed', 2, 0, 1, 1)).toEqual({ ok: false, reason: 'room' });
      expect(moveTargetAt(three, 'flowerbed', 2, 0, 2, 0)).toEqual({ ok: false, reason: 'here' });
      // The spots to light up are exactly the blocks a tap can move it to.
      const spots = moveSpots(g, 'flowerbed', 0, 0).map((s) => `${s.col},${s.row}`);
      expect(spots).toEqual(['1,0', '2,0', '3,0']);
    });

    describe('every move on random beds', () => {
      /** A seeded random (mulberry32). */
      const seeded = (seed: number) => () => {
        seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
      const SEEDS_BY_KIND = ['lettuce', 'strawberry', 'carrot', 'currant', 'apple'];
      function randomBed(rand: () => number, columns: number): GardenState {
        let g = bed('flowerbed', columns);
        const tries = 1 + Math.floor(rand() * 20);
        for (let k = 0; k < tries; k++) {
          const seed = SEEDS_BY_KIND[Math.floor(rand() * SEEDS_BY_KIND.length)]!;
          g = sown(g, seed, Math.floor(rand() * columns), Math.floor(rand() * 2));
        }
        return g;
      }
      const KIND_CELLS: Record<string, [number, number]> = {
        tree: [2, 2],
        bush: [1, 2],
        flower: [1, 1],
      };
      const mask = (p: Pick<Plant, 'seed' | 'col' | 'row'>) =>
        cellsOf(p).reduce((m, [c, r]) => m | (1 << (c * 2 + r)), 0);
      /** The best placement of the others by the rule, found by trying every one (no swap preference). */
      function bruteForce(g: GardenState, i: number, toCol: number, toRow: number) {
        const a = g.areas.flowerbed!;
        type Best = { count: number; distance: number; at: number[] };
        let best: Best | null = null;
        const at = a.plants.map((p) => p.col * 2 + p.row);
        at[i] = toCol * 2 + toRow;
        const step = (j: number, used: number, count: number, distance: number) => {
          if (j === a.plants.length) {
            const found = { count, distance, at: [...at] };
            const k = found.at.findIndex((v, n) => v !== best?.at[n]);
            if (
              !best ||
              count < best.count ||
              (count === best.count &&
                (distance < best.distance ||
                  (distance === best.distance && k >= 0 && found.at[k]! < best.at[k]!)))
            )
              best = found;
            return;
          }
          if (j === i) return step(j + 1, used, count, distance);
          const p = a.plants[j]!;
          const kind = SEEDS.find((s) => s.id === p.seed)!.kind;
          const [cols, rows] = KIND_CELLS[kind]!;
          for (let c = 0; c + cols <= a.columns; c++)
            for (let r = 0; r + rows <= 2; r++) {
              const m = mask({ seed: p.seed, col: c, row: r });
              if (m & used) continue;
              const d = Math.abs(c - p.col) + Math.abs(r - p.row);
              at[j] = c * 2 + r;
              step(j + 1, used | m, count + (d ? 1 : 0), distance + d);
            }
          at[j] = p.col * 2 + p.row;
        };
        step(0, mask({ ...a.plants[i]!, col: toCol, row: toRow }), 0, 0);
        return best as Best | null;
      }

      it('keeps every plant, inside the bed, never two on a cell, always the same answer', () => {
        const rand = seeded(42);
        for (let n = 0; n < 60; n++) {
          const g = randomBed(rand, 1 + Math.floor(rand() * 6));
          const a = g.areas.flowerbed!;
          for (const p of a.plants)
            for (let c = 0; c < a.columns; c++)
              for (let r = 0; r < 2; r++) {
                const done = moveTarget(g, 'flowerbed', p.col, p.row, c, r);
                expect(moveTarget(g, 'flowerbed', p.col, p.row, c, r)).toEqual(done);
                if (!done.ok) continue;
                const moved = movePlant(g, 'flowerbed', p.col, p.row, c, r);
                const plants = only(moved);
                expect(plants.map((q) => q.seed)).toEqual(a.plants.map((q) => q.seed));
                expect(plants[a.plants.indexOf(p)]).toMatchObject({ col: c, row: r });
                const cells = plants.flatMap((q) => cellsOf(q).map(([x, y]) => `${x},${y}`));
                expect(new Set(cells).size).toBe(cells.length);
                for (const q of plants)
                  expect(
                    fits(
                      { ...moved, areas: { flowerbed: { ...a, plants: [] } } },
                      'flowerbed',
                      q.seed,
                      q.col,
                      q.row,
                    ),
                  ).toBe(true);
              }
        }
      });

      it('moves the fewest plants, the shortest way unless it swaps, as trying every placement finds', () => {
        const rand = seeded(7);
        let lenient = 0;
        for (let n = 0; n < 80; n++) {
          const g = randomBed(rand, 2 + Math.floor(rand() * 3));
          const a = g.areas.flowerbed!;
          for (const [i, p] of a.plants.entries())
            for (let c = 0; c < a.columns; c++)
              for (let r = 0; r < 2; r++) {
                if (p.col === c && p.row === r) continue;
                const done = moveTarget(g, 'flowerbed', p.col, p.row, c, r);
                const best = bruteForce(g, i, c, r);
                if (!done.ok) {
                  if (done.reason === 'room') expect(best).toBeNull();
                  continue;
                }
                expect(best).not.toBeNull();
                expect(done.moves.length - 1).toBe(best!.count);
                const at = a.plants.map((q) => q.col * 2 + q.row);
                for (const m of done.moves) at[m.index] = m.col * 2 + m.row;
                if (at.every((v, k) => v === best!.at[k])) {
                  lenient++;
                  continue;
                }
                // Not the shortest: only a swap, which moves just the plants in the block.
                const block = mask({ ...p, col: c, row: r });
                for (const m of done.moves.slice(1))
                  expect(mask(a.plants[m.index]!) & block).not.toBe(0);
              }
        }
        expect(lenient).toBeGreaterThan(50);
      });

      it('stays fast on a full bed of six columns, moving a tree', () => {
        const g = full(
          6,
          ['apple', 0, 0],
          ['currant', 2, 0],
          ['lettuce', 3, 0],
          ['strawberry', 3, 1],
          ['apple', 4, 0],
        );
        const nine = full(
          6,
          ['lettuce', 0, 0],
          ['carrot', 0, 1],
          ['apple', 1, 0],
          ['strawberry', 3, 0],
          ['lettuce', 3, 1],
          ['currant', 4, 0],
          ['carrot', 5, 0],
          ['strawberry', 5, 1],
        );
        const flowers = full(
          6,
          ['apple', 0, 0],
          ...[2, 3, 4, 5].flatMap((c) => [
            ['lettuce', c, 0] as [string, number, number],
            ['strawberry', c, 1] as [string, number, number],
          ]),
        );
        // The slowest of three runs is noise (GC, JIT); the fastest is the search.
        const time = (run: () => void) =>
          Math.min(
            ...[0, 1, 2].map(() => {
              const t0 = performance.now();
              run();
              return performance.now() - t0;
            }),
          );
        let worst = 0;
        for (const garden of [g, nine, flowers])
          for (const p of only(garden).filter((q) => q.seed === 'apple'))
            for (let c = 0; c < 6; c++)
              worst = Math.max(
                worst,
                time(() => moveTarget(garden, 'flowerbed', p.col, p.row, c, 0)),
              );
        // And on random beds of six columns: every plant to every cell, and its spots.
        const rand = seeded(3);
        let calls = 0;
        const t0 = performance.now();
        for (let n = 0; n < 150; n++) {
          const garden = randomBed(rand, 6);
          for (const p of only(garden)) {
            moveSpots(garden, 'flowerbed', p.col, p.row);
            calls++;
          }
        }
        const average = (performance.now() - t0) / calls;
        expect(worst).toBeLessThan(3);
        expect(average).toBeLessThan(2);
      });
    });
  });

  it('columns grow one at a time up to 6; areas open once, the first with a game', () => {
    let g = bed();
    for (let i = 0; i < 10; i++) g = addColumn(g, 'flowerbed');
    expect(g.areas.flowerbed!.columns).toBe(GARDEN.maxColumns);
    expect(addColumn(g, 'meadow')).toBe(g);
    // The first area is Záhonek, whatever grade the first game is of (owner, 2026-12-14).
    expect(FIRST_AREA).toBe('flowerbed');
    expect(openFirstArea(emptyGarden()).areas).toEqual({
      flowerbed: { columns: GARDEN.startColumns, plants: [] },
    });
    expect(openFirstArea(g)).toBe(g);
    expect(openFirstArea(openArea(emptyGarden(), 'meadow')).areas).toEqual({
      meadow: { columns: GARDEN.startColumns, plants: [] },
    });
    expect(openAreas(openArea(g, 'meadow'))).toEqual(['flowerbed', 'meadow']);
  });
});

describe('growing, weeds and produce (by games, never by time)', () => {
  it('sunshine grows every area a drop; a flower takes 2 drops, a bush 4, a tree 8', () => {
    let g = sown(sown(bed('flowerbed', 3), 'lettuce', 0, 0), 'apple', 1, 0);
    g = openArea(g, 'meadow');
    g = plant(g, 'meadow', 'oats', 0, 0);
    g = sunshine(g);
    expect(stage(only(g)[0])).toBe('sprout');
    expect(stage(only(g, 'meadow')[0])).toBe('sprout');
    g = sunshine(g);
    expect(stage(only(g)[0])).toBe('grown');
    expect(dropsLeft(only(g)[1])).toBe(GARDEN.dropsToGrow.tree - 2);
  });

  it('the can fills only with right answers, up to full; the child pours it a drop at a time', () => {
    let g = sown(sown(bed('flowerbed', 3), 'lettuce', 0, 0), 'apple', 1, 0);
    expect(water(g, 0)).toBe(g);
    g = water(g, 3);
    expect(g.water).toBe(3);
    g = water(g, 7);
    expect(g.water).toBe(GARDEN.canSize);
    expect(water(g, 1)).toBe(g);
    // A drop on the tree: it grows a drop and is cared for; the can loses one.
    g = pour(g, 'flowerbed', 2, 1);
    expect(only(g)[1]).toMatchObject({ growth: 1, cared: true });
    expect(g.water).toBe(GARDEN.canSize - 1);
    // A grown plant drinks nothing; an empty cell neither.
    g = pour(pour(g, 'flowerbed', 0, 0), 'flowerbed', 0, 0);
    expect(stage(only(g)[0])).toBe('grown');
    expect(canPour(g, 'flowerbed', 0, 0)).toEqual({ ok: false, reason: 'grown' });
    expect(pour(g, 'flowerbed', 0, 0)).toBe(g);
    expect(canPour(g, 'flowerbed', 0, 1)).toEqual({ ok: false, reason: 'none' });
    // Poured out: nothing more.
    while (g.water > 0) g = pour(g, 'flowerbed', 1, 0);
    expect(canPour(g, 'flowerbed', 1, 0)).toEqual({ ok: false, reason: 'empty' });
  });

  it('produce every 5th game on a grown tree or bush; a one-cell plant is picked whole', () => {
    let g = sown(sown(bed('flowerbed', 3), 'carrot', 0, 0), 'apple', 1, 0);
    for (let i = 0; i < 40; i++) g = { ...sunshine(g), weeds: [] };
    // A one-cell plant bears nothing on it: it is ripe once grown, picked whole (one).
    expect(only(g).map((p) => p.produce)).toEqual([0, GARDEN.maxFruit]);
    expect(harvestYield(only(g)[0])).toBe(1);
    // A cared-for tree gives one more (a drop poured on it since the last harvest).
    g.areas.flowerbed!.plants[1].cared = true;
    expect(harvestYield(only(g)[1])).toBe(GARDEN.maxFruit + 1);
    expect(fruitWaiting(g)).toBe(1 + GARDEN.maxFruit + 1);
  });

  it('a one-cell plant is ripe once grown; picking it takes it out, its cell free again', () => {
    let g = sown(bed('flowerbed', 1), 'carrot', 0, 0);
    expect(harvestYield(only(g)[0])).toBe(0);
    expect(harvest(g, 'flowerbed', 0, 0)).toBe(g);
    g = sunshine(sunshine(g));
    expect(stage(only(g)[0])).toBe('grown');
    const picked = harvest(g, 'flowerbed', 0, 0);
    expect(picked.basket).toEqual({ carrot: 1 });
    expect(only(picked)).toEqual([]);
    // A full basket: it stays in the ground.
    expect(
      harvest({ ...g, basket: { carrot: GARDEN.basketMax } }, 'flowerbed', 0, 0).areas,
    ).toEqual(g.areas);
    // Trees and bushes stay and bear again.
    expect(pickedWhole({ seed: 'carrot' })).toBe(true);
    expect(pickedWhole({ seed: 'currant' })).toBe(false);
    expect(pickedWhole({ seed: 'apple' })).toBe(false);
    expect(gamesToFruit({ ...g, games: 7 }, 'flowerbed', null)).toBe(3);
    expect(gamesToFruit({ ...g, games: 7 }, 'meadow', { area: 'meadow' })).toBe(2);
  });

  it('the basket: at most 10 of a kind, the rest stays on the plant; taking is one at a time', () => {
    let g = sown(bed('flowerbed', 2), 'apple', 0, 0);
    g.areas.flowerbed!.plants[0] = { ...only(g)[0], growth: 8, produce: 3, cared: true };
    g.basket = { apple: 8 };
    g = harvest(g, 'flowerbed', 1, 1);
    expect(g.basket.apple).toBe(GARDEN.basketMax);
    expect(only(g)[0]).toMatchObject({ produce: 1, cared: true });
    expect(basketRoom(g, 'apple')).toBe(0);
    expect(harvest(g, 'flowerbed', 0, 0)).toBe(g);
    g = takeFromBasket(takeFromBasket(g, 'apple'), 'apple');
    expect(g.basket.apple).toBe(8);
    expect(takeFromBasket(g, 'carrot')).toBe(g);
  });
});

describe('weeds block plants (owner, 2026-12-14)', () => {
  const at = (area: string, col: number, row: number, when = 0) => ({ area, col, row, at: when });
  const cell = (area: string, col: number, row: number) => ({ area, col, row });
  it('every 4th game a weed, at plants first in a fixed order, then free cells; at most 3', () => {
    let g = sown(sown(bed('flowerbed', 3), 'carrot', 0, 0), 'apple', 1, 0);
    for (let i = 0; i < 4; i++) g = sunshine(g);
    expect(g.weeds).toEqual([at('flowerbed', 0, 0, 4)]);
    for (let i = 0; i < 4; i++) g = sunshine(g);
    expect(g.weeds).toEqual([at('flowerbed', 0, 0, 4), at('flowerbed', 1, 0, 8)]);
    for (let i = 0; i < 4; i++) g = sunshine(g);
    // Every plant has one: a free cell.
    expect(g.weeds.at(-1)).toEqual(at('flowerbed', 0, 1, 12));
    for (let i = 0; i < 12; i++) g = sunshine(g);
    expect(g.weeds).toHaveLength(GARDEN.maxWeeds);
    // The area with fewer weeds first.
    let two = openArea(sown(bed('flowerbed', 1), 'carrot', 0, 0), 'meadow');
    two = sown(two, 'oats', 0, 1, 'meadow');
    two = { ...two, games: 7, weeds: [at('flowerbed', 0, 1)] };
    expect(nextWeedSpot(two)).toEqual(at('meadow', 0, 1, 7));
    expect(nextWeedSpot(emptyGarden())).toBeNull();
  });

  it('a weed is placed once and never moves: more games, a pull of another, a plant moved elsewhere', () => {
    let g = sown(sown(bed('flowerbed', 3), 'carrot', 0, 0), 'apple', 1, 0);
    for (let i = 0; i < 8; i++) g = sunshine(g);
    const [first, second] = g.weeds;
    expect([first, second]).toEqual([at('flowerbed', 0, 0, 4), at('flowerbed', 1, 0, 8)]);
    for (let i = 0; i < 3; i++) g = sunshine(g);
    expect(g.weeds.slice(0, 2)).toEqual([first, second]);
    // Pulling the second leaves the first where it is.
    const pulled = pullWeed(g, second!);
    expect(pulled.weeds).toEqual([first]);
  });

  it('a weeded plant takes no drop, does not grow or bear and cannot be picked; pulling frees it', () => {
    let g = sown(sown(bed('flowerbed', 3), 'carrot', 0, 0), 'apple', 1, 0);
    g = { ...water(g, 5), weeds: [at('flowerbed', 1, 1)] };
    expect(weeded(g, 'flowerbed', only(g)[1])).toBe(true);
    expect(weeded(g, 'flowerbed', only(g)[0])).toBe(false);
    expect(canPour(g, 'flowerbed', 1, 0)).toEqual({ ok: false, reason: 'weed' });
    for (let i = 0; i < 3; i++) g = { ...sunshine(g), weeds: [at('flowerbed', 1, 1)] };
    expect(only(g).map((p) => p.growth)).toEqual([2, 0]);
    // Grown and full of fruit, but weeded: nothing to pick.
    g.areas.flowerbed!.plants[1] = { ...only(g)[1], growth: 8, produce: 2 };
    expect(harvest(g, 'flowerbed', 1, 0)).toBe(g);
    g = { ...g, weeds: [at('flowerbed', 0, 0), ...g.weeds] };
    expect(harvest(g, 'flowerbed', 0, 0)).toBe(g);
    // Its question answered right: the weed in that cell goes, the plant is free.
    const pulled = pullWeed(g, cell('flowerbed', 1, 1));
    expect(pulled.weeds).toEqual([at('flowerbed', 0, 0)]);
    expect(harvest(pulled, 'flowerbed', 1, 0).basket).toEqual({ apple: 2 });
    expect(pullWeed(g, cell('flowerbed', 2, 1))).toBe(g);
    expect(pullWeed(g, cell('meadow', 0, 0))).toBe(g);
  });

  it('a weed on a free cell blocks sowing there; a weeded plant does not move, nothing moves onto a weed', () => {
    let g = sown(bed('flowerbed', 3), 'carrot', 0, 0);
    g = { ...g, weeds: [at('flowerbed', 0, 1)] };
    expect(canSow(g, 'flowerbed', 'lettuce', 0, 1)).toBe(false);
    expect(canSow(g, 'flowerbed', 'currant', 1, 0)).toBe(true);
    expect(plant(g, 'flowerbed', 'lettuce', 0, 1)).toBe(g);
    expect(placeAt(g, 'flowerbed', 'lettuce', 0, 1)).toBeNull();
    expect(kindsAt(g, 'flowerbed', 0, 1)).toEqual([]);
    // Nothing moves onto the weed's cell.
    expect(moveTarget(g, 'flowerbed', 0, 0, 0, 1)).toEqual({ ok: false, reason: 'weed' });
    // The carrot weeded stays (owner, 2026-12-14: the weed first).
    const weededCarrot = { ...g, weeds: [at('flowerbed', 0, 0)] };
    expect(moveTarget(weededCarrot, 'flowerbed', 0, 0, 1, 1)).toEqual({
      ok: false,
      reason: 'weed',
    });
    expect(movePlant(weededCarrot, 'flowerbed', 0, 0, 1, 1)).toBe(weededCarrot);
    expect(MOVE_TEXT.weed).toBe('Nejdřív vytrhni plevel 🌿');
    // A weeded plant never makes room: a currant onto the weeded carrot's column is refused.
    let h = sown(sown(bed('flowerbed', 2), 'carrot', 0, 0), 'currant', 1, 0);
    h = { ...h, weeds: [at('flowerbed', 0, 0)] };
    expect(moveTarget(h, 'flowerbed', 1, 0, 0, 0)).toEqual({ ok: false, reason: 'weed' });
    // Others make room around it: a lettuce moves, the weeded carrot stays.
    let k = sown(sown(sown(bed('flowerbed', 3), 'carrot', 0, 0), 'lettuce', 1, 0), 'currant', 2, 0);
    k = { ...k, weeds: [at('flowerbed', 0, 0)] };
    const done = moveTarget(k, 'flowerbed', 2, 0, 1, 0);
    expect(done.ok).toBe(true);
    if (done.ok) expect(done.moves.some((m) => m.index === 0)).toBe(false);
    // Pulled out: the weed stays in its cell.
    const removed = removePlant(weededCarrot, 'flowerbed', 0, 0);
    expect(removed.weeds).toEqual([at('flowerbed', 0, 0)]);
    expect(canSow(removed, 'flowerbed', 'carrot', 0, 0)).toBe(false);
  });

  it('a cell as one word and back, strictly', () => {
    expect(cellKey(cell('flowerbed', 1, 0))).toBe('flowerbed-1-0');
    expect(parseCellKey('meadow-5-1')).toEqual(cell('meadow', 5, 1));
    for (const bad of ['', 'flowerbed-1', 'flowerbed-10-0', 'Flowerbed-1-0', '0', 'a-b-c'])
      expect(parseCellKey(bad)).toBeNull();
  });
});

describe('storage (normalizeGarden parses strictly)', () => {
  it('reads back what it wrote', () => {
    let g = sown(sown(bed('flowerbed', 3), 'lettuce', 0, 0), 'apple', 1, 0);
    g = {
      ...water(g, 2),
      games: 12,
      weeds: [{ ...at0('flowerbed', 0, 0), at: 8 }],
      basket: { apple: 4 },
    };
    expect(normalizeGarden(JSON.parse(JSON.stringify(g)))).toEqual(g);
  });

  it('drops what the data does not know or what does not fit; anything else is the empty garden', () => {
    expect(normalizeGarden(null)).toEqual(emptyGarden());
    expect(normalizeGarden({ version: 3 })).toEqual(emptyGarden());
    const g = normalizeGarden({
      version: 2,
      areas: {
        flowerbed: {
          columns: 2,
          plants: [
            null,
            { seed: 7 },
            { seed: 'lettuce', col: 0, row: 0 },
            // Overlaps the lettuce, past the columns, another area's seed, unknown.
            { seed: 'strawberry', col: 0, row: 0 },
            { seed: 'strawberry', col: 4, row: 0 },
            { seed: 'oats', col: 1, row: 0 },
            { seed: 'mandrake', col: 1, row: 1 },
          ],
        },
        volcano: { columns: 3, plants: [] },
      },
      water: 99,
      basket: { apple: -1, stardust: 2, carrot: 40 },
      weeds: [
        { area: 'flowerbed', col: 1, row: 1, at: 4 },
        { area: 'meadow', col: 0, row: 0, at: 4 },
        { area: 'flowerbed', col: 2, row: 0, at: 4 },
        null,
        // No game count; the same cell twice.
        { area: 'flowerbed', col: 1, row: 0 },
        { area: 'flowerbed', col: 1, row: 1, at: 8 },
        { area: 'flowerbed', col: 0, row: 0, at: 8 },
        { area: 'flowerbed', col: 0, row: 1, at: 12 },
        { area: 'flowerbed', col: 1, row: 0, at: 16 },
      ],
    });
    // Weeds in an open area's bed only, each cell once, at most 3.
    expect(g.weeds).toEqual([
      { area: 'flowerbed', col: 1, row: 1, at: 4 },
      { area: 'flowerbed', col: 0, row: 0, at: 8 },
      { area: 'flowerbed', col: 0, row: 1, at: 12 },
    ]);
    expect(Object.keys(g.areas)).toEqual(['flowerbed']);
    expect(g.areas.flowerbed).toEqual({
      columns: 2,
      plants: [{ seed: 'lettuce', col: 0, row: 0, growth: 0, produce: 0, cared: false }],
    });
    expect(g.water).toBe(GARDEN.canSize);
    expect(g.basket).toEqual({ carrot: GARDEN.basketMax });
  });
});
