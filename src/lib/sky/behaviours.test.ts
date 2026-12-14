import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ITEMS } from '../nest/catalogue.js';
import { SPELL_IDS } from '../nest/spells.js';
import {
  MOTIONS,
  PIECE_IDS,
  PIECE_RADIUS,
  SKY_BEHAVIOURS,
  SKY_ITEM_IDS,
  type SkyEffectId,
} from './behaviours.js';
import { PIECES } from './pieces.js';

const source = (file: string) => readFileSync(join(import.meta.dirname, file), 'utf8');

describe('sky behaviours', () => {
  it('every spell and every sky item has a behaviour, and nothing else', () => {
    const sky = ITEMS.filter((i) => i.category === 'sky').map((i) => i.id);
    expect([...SKY_ITEM_IDS].sort()).toEqual(sky.sort());
    expect(Object.keys(SKY_BEHAVIOURS).sort()).toEqual([...SPELL_IDS, ...SKY_ITEM_IDS].sort());
  });

  it.each(Object.keys(SKY_BEHAVIOURS))('%s: its pieces are drawn, its numbers sensible', (id) => {
    const layers = SKY_BEHAVIOURS[id as SkyEffectId];
    expect(layers.length).toBeGreaterThan(0);
    for (const b of layers) {
      expect(PIECES[b.piece], b.piece).toBeDefined();
      expect(MOTIONS).toContain(b.motion);
      expect(b.colors.length).toBeGreaterThan(0);
      for (const c of b.colors) expect(c).toMatch(/^#[0-9a-f]{6}$/);
      expect(b.band[0]).toBeGreaterThanOrEqual(0);
      expect(b.band[1]).toBeLessThanOrEqual(1);
      expect(b.band[0]).toBeLessThan(b.band[1]);
      expect(b.speed[0]).toBeGreaterThan(0);
      expect(b.speed[0]).toBeLessThanOrEqual(b.speed[1]);
      expect(b.amplitude[0]).toBeLessThanOrEqual(b.amplitude[1]);
      if (b.motion === 'twinkle' || b.motion === 'shimmer') expect(b.amplitude[1]).toBeLessThan(1);
      if (b.kind === 'scatter') {
        expect(b.density).toBeGreaterThan(0);
        expect(PIECE_RADIUS[b.piece]).toBeGreaterThan(0);
        expect(b.size[0]).toBeGreaterThan(0);
      } else {
        expect(b.strands).toBeGreaterThan(0);
        expect(PIECE_RADIUS[b.piece]).toBe(0);
      }
    }
  });

  it('every piece has its drawing, no piece is left unused', () => {
    expect(Object.keys(PIECES).sort()).toEqual([...PIECE_IDS].sort());
    const used = new Set(Object.values(SKY_BEHAVIOURS).flatMap((l) => l.map((b) => b.piece)));
    expect([...used].sort()).toEqual([...PIECE_IDS].sort());
  });

  it('moves only through `.move` rules, every motion with its rule', () => {
    const art = source('./SkyEffect.svelte');
    // Motion only through `.move` rules, so `still` and reduced motion hold it.
    const animated = [...art.matchAll(/([^\n{}]+)\{\s*animation:/g)].map((m) => m[1]!.trim());
    for (const selector of animated) expect(selector).toMatch(/\.move$/);
    for (const motion of MOTIONS.filter((m) => m !== 'none'))
      expect(animated, motion).toContain(`.m-${motion}.move`);
    // No piece animates itself: the renderer moves them all.
    for (const file of Object.values(
      import.meta.glob('./pieces/*.svelte', { query: '?raw', import: 'default', eager: true }),
    ) as string[])
      expect(file).not.toMatch(/animation|@keyframes/);
  });
});
