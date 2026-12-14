import { describe, expect, it } from 'vitest';
import { SKY_BEHAVIOURS, type SkyEffectId } from '../sky/behaviours.js';
import { envelope, layoutEffect, type Box } from '../sky/layout.js';
import { NEST_HIT, WORLD } from './layout.js';
import { WORLD_SKY, worldSkyClear } from './sky.js';

const overlaps = (a: Box, b: Box) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

describe("the world's sky", () => {
  it('is the whole sky, down to the horizon', () => {
    expect(WORLD_SKY).toMatchObject({ x: 0, y: 0, width: WORLD.width, horizon: WORLD.horizon });
    expect(worldSkyClear()).toContainEqual(NEST_HIT);
  });

  it.each(Object.keys(SKY_BEHAVIOURS))(
    '%s: once over the whole sky, above the horizon and off everything tapped',
    (id) => {
      const clear = worldSkyClear();
      for (const layer of layoutEffect(id as SkyEffectId, WORLD_SKY, clear))
        for (const p of layer) {
          if (p.width) {
            // A span: across the sky, its foot no lower than the horizon.
            expect(p.y + p.height).toBeLessThanOrEqual(WORLD.horizon + 0.01);
            continue;
          }
          const e = envelope(p);
          expect(e.y + e.height).toBeLessThanOrEqual(WORLD.horizon);
          for (const c of clear) expect(overlaps(e, c)).toBe(false);
        }
    },
  );

  it('spreads a scatter over every column of places, not one block repeated', () => {
    const [stars] = layoutEffect('sky-stars', WORLD_SKY, worldSkyClear());
    const cols = [0, 1, 2].map((c) =>
      stars!
        .filter((s) => s.x >= c * WORLD.col && s.x < (c + 1) * WORLD.col)
        .map((s) => `${(s.x - c * WORLD.col).toFixed(0)}:${s.y.toFixed(0)}`),
    );
    for (const col of cols) expect(col.length).toBeGreaterThan(3);
    expect(cols[0]).not.toEqual(cols[1]);
    expect(cols[1]).not.toEqual(cols[2]);
  });
});
