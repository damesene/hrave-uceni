/**
 * The world's sky for the sky effects (`src/lib/sky/`): today's spell and the
 * sky got in the nest are drawn once over the whole world's sky (no copy per
 * place), by the same renderer and data as in the nest. `WORLD_SKY` is the
 * box (the sky down to the horizon, pieces at `scale` of their nest size),
 * `worldSkyClear()` what no piece may reach: everything that takes a tap and
 * the signs' band.
 */
import { GARDEN } from '../economy/numbers.js';
import type { Box, SkyBox } from '../sky/layout.js';
import {
  BED_TOP,
  bedBox,
  bedTools,
  CAN_BOX,
  FEEDING_SPOTS,
  FRIENDS_BOOK,
  NEST_HIT,
  signBand,
  THING_SPOTS,
  WORLD,
} from './layout.js';
import { PLACES } from './places.js';

export const WORLD_SKY: SkyBox = {
  x: 0,
  y: 0,
  width: WORLD.width,
  horizon: WORLD.horizon,
  scale: 0.75,
};

/** Everything in the world that takes a tap, and each place's signs' band. */
export function worldSkyClear(): Box[] {
  return [
    NEST_HIT,
    FRIENDS_BOOK.hit,
    ...Object.values(FEEDING_SPOTS).map((f) => f.hit),
    ...Object.values(THING_SPOTS),
    ...PLACES.flatMap((p) => {
      const band = { x: p.col * WORLD.col, y: signBand(p.id), width: WORLD.col, height: 60 };
      if (BED_TOP[p.id] === undefined) return [band];
      const tools = bedTools(p.id);
      return [
        band,
        bedBox(p.id, GARDEN.maxColumns, true),
        { ...tools.can, ...CAN_BOX },
        { ...tools.basket, width: 92, height: 80 },
      ];
    }),
  ];
}
