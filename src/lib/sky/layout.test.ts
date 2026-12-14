import { describe, expect, it } from 'vitest';
import { SKY_BEHAVIOURS, type Scatter, type SkyEffectId } from './behaviours.js';
import {
  bandOf,
  envelope,
  layoutEffect,
  layoutSky,
  scatterCount,
  type Box,
  type SkyBox,
} from './layout.js';

const NEST: SkyBox = { x: 0, y: 28, width: 400, horizon: 234, scale: 1 };
const WIDE: SkyBox = { x: 0, y: 0, width: 1080, horizon: 170, scale: 0.75 };
const EFFECTS = Object.keys(SKY_BEHAVIOURS) as SkyEffectId[];
const SCATTERS = EFFECTS.flatMap((id) =>
  SKY_BEHAVIOURS[id].flatMap((b, i) => (b.kind === 'scatter' ? [[`${id}:${i}`, b] as const] : [])),
);
const overlaps = (a: Box, b: Box) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

describe('the sky layout', () => {
  it('gives the same picture for the same input, another for another seed', () => {
    for (const box of [NEST, WIDE])
      for (const id of EFFECTS) expect(layoutEffect(id, box)).toEqual(layoutEffect(id, box));
    const stars = SKY_BEHAVIOURS['sky-stars'][0]!;
    expect(layoutSky(WIDE, stars, 'a')).not.toEqual(layoutSky(WIDE, stars, 'b'));
  });

  describe.each(SCATTERS)('%s', (seed, b) => {
    const clear: Box[] = [{ x: 150, y: 90, width: 120, height: 200 }];
    it.each([
      ['the nest', NEST],
      ['the world', WIDE],
    ] as const)(
      'in %s: as many as its density, apart, in the sky, off the clear boxes',
      (_, box) => {
        const placed = layoutSky(box, b, seed, clear);
        // Density: the count for its band, unless the clear box leaves too little room.
        const free = layoutSky(box, b, seed);
        expect(free).toHaveLength(scatterCount(box, b));
        expect(placed.length).toBeGreaterThan(0);
        expect(placed.length).toBeLessThanOrEqual(scatterCount(box, b));
        const band = bandOf(box, b);
        for (const p of placed) {
          const e = envelope(p);
          // In its band, the whole piece with its motion inside the box and above the horizon.
          expect(p.y).toBeGreaterThanOrEqual(band.y);
          expect(p.y).toBeLessThanOrEqual(band.y + band.height);
          expect(e.x).toBeGreaterThanOrEqual(box.x);
          expect(e.x + e.width).toBeLessThanOrEqual(box.x + box.width);
          expect(e.y).toBeGreaterThanOrEqual(box.y);
          expect(e.y + e.height).toBeLessThanOrEqual(box.horizon);
          for (const c of clear) expect(overlaps(e, c)).toBe(false);
          // Its own motion, under way: a duration in range, a delay within it.
          expect(p.duration).toBeGreaterThanOrEqual(b.speed[0]);
          expect(p.duration).toBeLessThanOrEqual(b.speed[1]);
          expect(p.delay).toBeLessThanOrEqual(0);
          expect(-p.delay).toBeLessThanOrEqual(p.duration);
          expect(b.colors).toContain(p.color);
        }
        // Apart: no two closer than a third of the even spacing (no clumps).
        const spacing = Math.sqrt((band.width * band.height) / free.length);
        for (const set of [free, placed])
          for (let i = 0; i < set.length; i++)
            for (let j = i + 1; j < set.length; j++)
              expect(Math.hypot(set[i]!.x - set[j]!.x, set[i]!.y - set[j]!.y)).toBeGreaterThan(
                spacing / 3,
              );
      },
    );
  });

  it('varies the motion per piece: no two in step', () => {
    for (const [seed, b] of SCATTERS) {
      const placed = layoutSky(WIDE, b, seed);
      if (placed.length < 3) continue;
      const keys = new Set(placed.map((p) => `${p.duration}:${p.delay}`));
      expect(keys.size, seed).toBe(placed.length);
    }
  });

  it('counts by density per 100 × 100 piece units, the same look in any box', () => {
    const stars = SKY_BEHAVIOURS['sky-stars'][0] as Scatter;
    const band = bandOf(WIDE, stars);
    const unit = 100 * WIDE.scale;
    expect(scatterCount(WIDE, stars)).toBe(
      Math.round((stars.density * band.width * band.height) / unit / unit),
    );
    // The wide sky holds many more than the nest, not three copies of it.
    expect(scatterCount(WIDE, stars)).toBeGreaterThan(3 * scatterCount(NEST, stars));
  });

  it('lays a span across its band in strands, each with its own motion', () => {
    const [rainbow] = layoutEffect('rainbow', WIDE);
    expect(rainbow).toHaveLength(6);
    for (const [i, s] of rainbow!.entries()) {
      expect(s.index).toBe(i);
      expect(s.width).toBeGreaterThan(0.8 * WIDE.width);
      expect(s.y + s.height).toBeCloseTo(WIDE.horizon);
    }
    expect(new Set(rainbow!.map((s) => s.delay)).size).toBe(6);
  });
});
