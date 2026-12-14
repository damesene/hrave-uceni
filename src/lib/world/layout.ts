/**
 * Where things stand in the owl's world, in world units (owner, "the owl's
 * world"): the world is `WORLD.width` × `WORLD.height`, a place one cell of
 * `WORLD.col` × `WORLD.row` (`PLACES` gives each place its cell). The page
 * scales it as a whole. Pure data and small rules, unit-tested; the drawings
 * live in `src/lib/world/art/`.
 */
import { GARDEN } from '../economy/numbers.js';
import type { AreaState } from '../garden/garden.js';
import { cellsOf } from '../garden/garden.js';
import type { AnimalId, FeedingPlaceId } from '../nest/animals.js';
import { getPlace, type PlaceId } from './places.js';
import type { ThingId } from './things.js';

export const WORLD = {
  width: 1080,
  height: 1000,
  col: 360,
  row: 500,
  /** Scenery drawn past the sides, seen when a wide screen shows the world whole. */
  bleed: 700,
  /** The sky's lower edge. */
  horizon: 170,
} as const;

/**
 * The land's far edge, the hills against the sky (a closed path down to the
 * world's foot, `bleed` units past each side). The scenery draws the far hills
 * with it and the night tint covers exactly it, so no hill is left out of the
 * night.
 */
export function landPath(bleed: number): string {
  return (
    `M${-bleed} 140Q${-bleed / 2} 104 -120 136Q-40 150 0 150Q120 112 260 138Q400 104 560 136` +
    `Q720 108 860 132Q980 110 1080 128Q1300 100 1500 134Q${1080 + bleed / 2} 112 ${1080 + bleed} 130` +
    `V${WORLD.height}H${-bleed}Z`
  );
}

/**
 * The far conifers on the hills, `[x, y, scale]` at the trunk's foot, and
 * their shape (`CONIFER`, in tree units). They rise above the land into the
 * sky, so the night tint covers them as well as `landPath`.
 */
export const CONIFERS: readonly (readonly [number, number, number])[] = [
  [740, 210, 1],
  [800, 180, 1.2],
  [880, 200, 1.1],
  [960, 170, 1.3],
  [1040, 200, 1.15],
  [700, 160, 0.6],
  [640, 150, 0.45],
  [430, 148, 0.4],
  [1120, 190, 1.2],
  [1200, 160, 1.4],
  [1290, 200, 1.1],
  [1380, 170, 1.25],
  [1470, 190, 0.9],
  [1560, 156, 0.7],
  [-260, 150, 0.6],
  [-420, 146, 0.5],
];
export const CONIFER = {
  trunk: 'M-4 0V14H4V0Z',
  crown: 'M0 -96L-30 -40H-18L-40 0H40L18 -40H30Z',
} as const;

/** A place's top left corner. */
export function originOf(place: PlaceId): { x: number; y: number } {
  const p = getPlace(place);
  return { x: p.col * WORLD.col, y: p.row * WORLD.row };
}

/** The tree with the nest: its trunk's foot and scale; the nest is in its fork. */
export const TREE = { x: 160, y: 926, k: 0.9 } as const;
/** The owl in the nest (a box in world units). */
export const OWL = { x: TREE.x - 62, y: 588, width: 124 } as const;
/** The nest's tap area in the tree, around the owl: the way into the nest. */
export const NEST_HIT = { x: TREE.x - 60, y: OWL.y + 2, width: 120, height: 110 } as const;

/**
 * The friends' book ("Kamarádi") on the tree's short left branch, beside
 * the nest (owner: by the nest, not on the ground): its foot (x, y), its scale, and its tap area (at least 48px
 * at the world's smallest scale, 0.7). It covers no feeding place, animal,
 * wish bubble, the owl or the signs (`layout.test.ts`).
 */
export const FRIENDS_BOOK = {
  x: 54,
  y: 716,
  k: 0.82,
  hit: { x: 16, y: 648, width: 74, height: 74 },
} as const;

/**
 * Today's spell over the sky: the nest's spell drawing (`Spells.svelte`, the
 * scene's 400 × 300 units) once over each column of places, scaled by `k`
 * and centred in it. Its rainbow's feet (scene y 210) stand on the far hills,
 * just above the horizon; only the lowest bubbles rise from below it.
 */
export const SPELL_SKY = { k: 0.75, scene: { width: 400, height: 300 } } as const;
/** A scene drawing (400 units wide) once over each column of places, scaled by `k`, centred in it. */
function overColumns(k: number, width: number): { x: number; y: number; k: number }[] {
  return Array.from({ length: WORLD.width / WORLD.col }, (_, col) => ({
    x: col * WORLD.col + (WORLD.col - width * k) / 2,
    y: 0,
    k,
  }));
}
/** Where the spell drawing stands over each column of places (top left and scale, world units). */
export function spellSkies(): { x: number; y: number; k: number }[] {
  return overColumns(SPELL_SKY.k, SPELL_SKY.scene.width);
}

/**
 * The sky got in the nest (category `sky`: stars, leaves, snow, fireflies,
 * aurora) over the world's sky: the nest's own drawing (the scene's 400 ×
 * 300 units) once over each column of places, scaled by `k` and centred in
 * it, like the spell. `lowest` is the lowest scene y any sky drawing reaches
 * (the leaves at the bottom of their float), so all of it stays above the
 * horizon, over nothing that takes a tap.
 */
export const SKY_ITEM = { k: 0.7, lowest: 240, scene: { width: 400, height: 300 } } as const;

/**
 * A sky drawn as one piece rather than scattered things (the aurora's bands,
 * scene x -10 to 410): once across the whole world's width, stretched
 * sideways, its ends fading out (`SKY_FADE`), so no copy ends in a cut.
 */
const ACROSS: ReadonlySet<string> = new Set(['sky-aurora']);
const ACROSS_SPAN = { from: -10, to: 410 } as const;
/** The share of the world's width over which an across sky fades in at each end. */
export const SKY_FADE = 0.12;
/** Extra props of a sky drawing in the world: snowflakes a little larger at the world's scale. */
export const SKY_ARGS: Readonly<Record<string, Record<string, number>>> = {
  'sky-snow': { flake: 1.5 },
};

/** Where a sky item's drawing stands (top left, scale across and down, world units): over each column, or once across. */
export function skyItemSkies(
  id: string,
): { x: number; y: number; kx: number; ky: number; across: boolean }[] {
  if (ACROSS.has(id)) {
    const kx = WORLD.width / (ACROSS_SPAN.to - ACROSS_SPAN.from);
    return [{ x: -ACROSS_SPAN.from * kx, y: 0, kx, ky: SKY_ITEM.k, across: true }];
  }
  return overColumns(SKY_ITEM.k, SKY_ITEM.scene.width).map(({ x, y, k }) => ({
    x,
    y,
    kx: k,
    ky: k,
    across: false,
  }));
}

/** A feeding place: where its drawing stands (x, y) and its tap area. */
export interface FeedingSpot {
  x: number;
  y: number;
  hit: { x: number; y: number; width: number; height: number };
}

export const FEEDING_SPOTS: Record<FeedingPlaceId, FeedingSpot> = {
  // On the tree's long branch.
  'bird-feeder': { x: 296, y: 682, hit: { x: 246, y: 682, width: 100, height: 110 } },
  // At the tree's foot.
  'nut-bowl': { x: 58, y: 978, hit: { x: 14, y: 936, width: 88, height: 56 } },
  // At the forest edge.
  krmelec: { x: 900, y: 444, hit: { x: 812, y: 300, width: 176, height: 160 } },
  // By the fence.
  bowl: { x: 880, y: 788, hit: { x: 836, y: 748, width: 88, height: 56 } },
};

/** How a feeding place's drawing is scaled. */
export const FEEDING_SCALE: Record<FeedingPlaceId, number> = {
  'bird-feeder': 0.82,
  'nut-bowl': 0.9,
  krmelec: 0.92,
  bowl: 1,
};

/** Where an animal is drawn: its foot (x, y), its scale (negative x: it faces left). */
export interface AnimalSpot {
  x: number;
  y: number;
  k: number;
  flip?: boolean;
}

/** The feeding animals and the owlet: fixed spots by their place. */
const FIXED: Partial<Record<AnimalId, AnimalSpot>> = {
  sparrow: { x: 322, y: 792, k: 0.82 },
  tit: { x: 268, y: 752, k: 1 },
  jay: { x: 270, y: 800, k: 0.82, flip: true },
  squirrel: { x: 112, y: 972, k: 1.05 },
  deer: { x: 784, y: 458, k: 1.35 },
  hare: { x: 1030, y: 462, k: 1.15, flip: true },
  hedgehog: { x: 800, y: 808, k: 1.2 },
  badger: { x: 978, y: 816, k: 1.2, flip: true },
  owlet: { x: 92, y: 646, k: 0.9 },
};

/**
 * The garden animals by the bed they stay at, never in it (owner,
 * 2026-12-14): by the Záhonek in the grass under its can and basket, by
 * Louka over its bed's far edge, clear of its name.
 */
const BY_BED: Partial<Record<PlaceId, Partial<Record<AnimalId, AnimalSpot>>>> = {
  flowerbed: {
    ladybird: { x: 452, y: 980, k: 1.2 },
    butterfly: { x: 532, y: 968, k: 1 },
    snail: { x: 608, y: 984, k: 1 },
    mouse: { x: 684, y: 980, k: 1 },
  },
  meadow: {
    ladybird: { x: 412, y: 202, k: 1.2 },
    butterfly: { x: 462, y: 196, k: 1 },
    snail: { x: 626, y: 204, k: 1 },
    mouse: { x: 682, y: 204, k: 1, flip: true },
  },
};

/** Where an animal is drawn at its place (`placeOfAnimal`). */
export function animalSpot(id: AnimalId, place: PlaceId): AnimalSpot {
  const fixed = FIXED[id];
  if (fixed) return fixed;
  const by = BY_BED[place]?.[id];
  if (by) return by;
  const o = originOf(place);
  return { x: o.x + 180, y: (BED_TOP[place] ?? o.y + 150) - 20, k: 1 };
}

/**
 * The top of the signs' band (world units), in the path between the rows:
 * on a far place under its can and basket, on a near place over its beds
 * (with the place's name above it).
 */
export const SIGN_BAND = { far: 520, near: 570 } as const;
/** A place whose band stands elsewhere: higher over and at the nest, clear of the owl and her bubble. */
const SIGN_BAND_AT: Partial<Record<PlaceId, number>> = { pond: 480, nest: 496 };
/** The signs' band at a place (world units). */
export function signBand(place: PlaceId): number {
  const p = getPlace(place);
  return SIGN_BAND_AT[place] ?? SIGN_BAND[p.row === 0 ? 'far' : 'near'];
}

/** The wish bubble's size in world units. */
export const WISH_BOX = { width: 60, height: 52 } as const;

/**
 * Where a wish bubble stands by its animal (top left, world units): above
 * it, else to its right or left, else higher up; the first spot that covers
 * no feeding place (a bubble over the feeder would take its taps) and stays
 * in the animal's own place.
 */
export function wishSpot(spot: AnimalSpot): { x: number; y: number } {
  const top = spot.y - 56 * spot.k;
  const side = 34 * spot.k + 4;
  const { width: w, height: h } = WISH_BOX;
  const candidates = [
    { x: spot.x - w / 2, y: top - h - 6 },
    { x: spot.x + side, y: top - h / 2 },
    { x: spot.x - side - w, y: top - h / 2 },
    { x: spot.x - side - w, y: top - h - 6 },
    { x: spot.x + side, y: top - h - 6 },
    ...[1, 2, 3].map((n) => ({ x: spot.x - w / 2, y: top - h - 6 - n * 60 })),
  ];
  const col = Math.floor(spot.x / WORLD.col);
  const row = Math.floor((spot.y - 1) / WORLD.row);
  const clear = (b: { x: number; y: number }) =>
    b.x >= col * WORLD.col &&
    b.x + w <= (col + 1) * WORLD.col &&
    b.y >= row * WORLD.row &&
    [...Object.values(FEEDING_SPOTS), { hit: THING_SPOTS.beehive }, ...toolBoxes()].every(
      ({ hit }) =>
        b.x + w <= hit.x ||
        b.x >= hit.x + hit.width ||
        b.y + h <= hit.y ||
        b.y >= hit.y + hit.height,
    );
  return candidates.find(clear) ?? candidates[0]!;
}

/** Every bed's can and basket as boxes (a wish bubble never covers them). */
function toolBoxes(): { hit: { x: number; y: number; width: number; height: number } }[] {
  return (Object.keys(BED_TOP) as PlaceId[]).flatMap((place) => {
    const { can, basket } = bedTools(place);
    return [
      { hit: { x: can.x, y: can.y, width: CAN_BOX.width, height: CAN_BOX.height } },
      { hit: { x: basket.x, y: basket.y, width: 92, height: 80 } },
    ];
  });
}

/** A bed's top edge in world units, by its place. */
export const BED_TOP: Partial<Record<PlaceId, number>> = { meadow: 206, flowerbed: 650 };

/**
 * The Záhonek's yard (owner, 2026-12-14): fenced soil holding its widest bed,
 * its back fence with a gate where the path comes in (`gate`, x and width),
 * its right side the fence U plotu. World units.
 */
export const GARDEN_YARD = {
  x: 376,
  y: 596,
  width: 334,
  height: 256,
  gate: { x: 516, width: 46 },
} as const;
/** Louka's mown patch in the tall grass around its bed (an ellipse, world units). */
export const MEADOW_PATCH = { cx: 540, cy: 306, rx: 178, ry: 122 } as const;
/**
 * The beehive at the forest edge by the meadow, on the hedge's line left of
 * the krmelec (its foot), clear of the deer and its wish bubble.
 */
export const BEEHIVE = { x: 760, y: 300 } as const;

/**
 * Where each thing of the world (`src/lib/world/things.ts`) takes its taps,
 * world units: a feeding place inside its own tap area, the beehive around
 * its drawing. A thing not built yet stands as the shared fence with a sign
 * (`BedFence`) in this box. At least 48px at the smallest scale (0.7), clear
 * of the signs, the other things and the animals of other places, and the
 * hive of every wish bubble (`layout.test.ts`).
 */
export const THING_SPOTS: Record<ThingId, { x: number; y: number; width: number; height: number }> =
  {
    'nut-bowl': { x: 14, y: 910, width: 84, height: 82 },
    bowl: { x: 838, y: 724, width: 84, height: 80 },
    krmelec: { x: 846, y: 344, width: 108, height: 112 },
    beehive: { x: 725, y: 204, width: 70, height: 96 },
  };

/** A bed cell's width in world units (narrower for a wide bed, so it stays in its place). */
export function cellWidth(columns: number, fence: boolean): number {
  return Math.min(64, Math.floor(320 / (columns + (fence ? 0.7 : 0))));
}
/** A bed row's height in world units. */
export const rowHeight = (cell: number): number => Math.round(cell * 1.28);

/** A bed's box in world units: centred in its place, under its top edge. */
export function bedBox(
  place: PlaceId,
  columns: number,
  fence: boolean,
): { x: number; y: number; cell: number; row: number; width: number; height: number } {
  const cell = cellWidth(columns, fence);
  const row = rowHeight(cell);
  const width = (columns + (fence ? 0.7 : 0)) * cell;
  const o = originOf(place);
  return {
    x: o.x + (WORLD.col - width) / 2,
    y: BED_TOP[place] ?? o.y + 150,
    cell,
    row,
    width,
    height: row * GARDEN.rows + 26,
  };
}

/** The can's and the basket's spots by a bed (world units): under it, never over a plant. */
export function bedTools(place: PlaceId): {
  can: { x: number; y: number };
  basket: { x: number; y: number };
} {
  const o = originOf(place);
  const top = BED_TOP[place] ?? o.y + 150;
  return { can: { x: o.x + 50, y: top + 206 }, basket: { x: o.x + 258, y: top + 200 } };
}

/** The can's size in world units. */
export const CAN_BOX = { width: 100, height: 75 } as const;

/**
 * Where the weeds of an area stand (owner, 2026-12-14): on free cells first
 * (left to right, the far row first), in the cell's soil; then at the foot of
 * a plant, one plant after another, centred under its block and as wide as it
 * (`span`, its columns: a tree's weed is bigger), never up in its crown.
 * `col` may be a half column (the middle of a two-column block).
 */
export function weedCells(
  area: AreaState,
  count: number,
): { col: number; row: number; span: number }[] {
  const taken = new Set(area.plants.flatMap((p) => cellsOf(p).map(([c, r]) => `${c}:${r}`)));
  const free: { col: number; row: number; span: number }[] = [];
  for (let row = 0; row < GARDEN.rows; row++)
    for (let col = 0; col < area.columns; col++)
      if (!taken.has(`${col}:${row}`)) free.push({ col, row, span: 1 });
  const feet = [...area.plants]
    .sort((a, b) => a.col - b.col || a.row - b.row)
    .map((p) => {
      const cells = cellsOf(p);
      const cols = new Set(cells.map(([c]) => c)).size;
      const bottom = Math.max(...cells.map(([, r]) => r));
      return { col: p.col + (cols - 1) / 2, row: bottom, span: cols };
    });
  const order = [...free, ...feet];
  if (!order.length) return [];
  return Array.from({ length: count }, (_, i) => order[i % order.length]!);
}
