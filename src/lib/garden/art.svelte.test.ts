// @vitest-environment jsdom
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import GardenDone from '#lib/components/GardenDone.svelte';
import { ANIMAL_ART } from '#lib/nest/animal-art.js';
import { ANIMAL_IDS } from '#lib/nest/animals.js';
import AnimalPicture from '#lib/nest/art/AnimalPicture.svelte';
import { PRODUCE } from './seeds.js';
import PlotPicture from './art/PlotPicture.svelte';
import ProducePicture from './art/ProducePicture.svelte';
import WateringCan from './art/WateringCan.svelte';
import { fullGrowth } from './garden.js';
import { AREA_IDS, areaSeeds, CAN_SIZE, SEEDS } from './seeds.js';
import AreaBackdrop from './art/AreaBackdrop.svelte';

const at = { col: 0, row: 0 };

let app: ReturnType<typeof mount> | undefined;
afterEach(() => {
  if (app) unmount(app);
  app = undefined;
  document.body.innerHTML = '';
});

function show<P extends Record<string, unknown>>(component: unknown, props: P) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- each drawing its own props
  app = mount(component as any, { target: document.body, props });
  flushSync();
  return document.body;
}

describe('garden drawings', () => {
  it('every animal has its drawing (one picture everywhere)', () => {
    for (const id of ANIMAL_IDS) {
      expect(ANIMAL_ART[id]).toBeDefined();
      const el = show(AnimalPicture, { id, still: true });
      expect(
        el.querySelector(`[data-animal="${id}"]`)!.querySelectorAll('path, ellipse, circle').length,
      ).toBeGreaterThan(2);
      unmount(app!);
      app = undefined;
    }
  });

  it('every produce has its own drawing', () => {
    const drawn = new Set<string>();
    for (const id of Object.keys(PRODUCE)) {
      const el = show(ProducePicture, { id });
      const svg = el.querySelector(`[data-produce="${id}"]`)!;
      expect(svg.querySelectorAll('path, ellipse, circle').length, id).toBeGreaterThan(1);
      drawn.add(svg.innerHTML.replace(/<!---->/g, ''));
      unmount(app!);
      app = undefined;
    }
    // Currant and blueberry share a shape in their own colours; no two are the same picture.
    expect(drawn.size).toBe(Object.keys(PRODUCE).length);
  });

  it.each(SEEDS.map((s) => [s.id, s] as const))(
    '%s draws every stage, the grown one moving',
    (_, seed) => {
      const full = fullGrowth(seed);
      const stages: string[] = [];
      for (const growth of [0, 1, full - 1, full]) {
        const el = show(PlotPicture, {
          plant: { ...at, seed: seed.id, growth, produce: seed.produce ? 2 : 0, cared: false },
        });
        const svg = el.querySelector('svg')!;
        stages.push(svg.getAttribute('data-stage')!);
        expect(svg.querySelectorAll('path, circle, ellipse').length).toBeGreaterThan(1);
        if (growth === full) {
          expect(svg.querySelector('.move')).not.toBeNull();
          // Its own shape.
          expect(svg.querySelector('[data-shape]')!.getAttribute('data-shape')).toBe(seed.shape);
        }
        unmount(app!);
        app = undefined;
      }
      expect(stages[0]).toBe('seed');
      expect(stages[3]).toBe('grown');
      // A still picture (a card, reduced motion's look) has no moving part.
      const still = show(PlotPicture, {
        plant: { ...at, seed: seed.id, growth: full, produce: 0, cared: false },
        still: true,
      });
      expect(still.querySelector('.move')).toBeNull();
    },
  );

  it.each(AREA_IDS)('the %s area has its own ground and plants of every kind', (area) => {
    const el = show(AreaBackdrop, { area });
    expect(el.querySelector(`svg[data-area="${area}"]`)).not.toBeNull();
    expect(el.querySelector('.plain')).toBeNull();
    expect(new Set(areaSeeds(area).map((s) => s.kind)).size).toBe(3);
  });

  it('an empty plot is dug soil', () => {
    const el = show(PlotPicture, { plant: null });
    expect(el.querySelector('svg')!.getAttribute('data-stage')).toBe('empty');
  });

  it('the can fills from the bottom, a level step per drop, empty without water', () => {
    const surface = (level: number) => {
      if (app) unmount(app);
      app = undefined;
      const el = show(WateringCan, { level });
      expect(el.querySelector('[data-water-level]')!.getAttribute('data-water-level')).toBe(
        String(level),
      );
      const water = el.querySelector('[data-testid="can-water"]');
      return water ? Number(water.getAttribute('d')!.match(/^M[\d.]+ ([\d.]+)/)![1]) : null;
    };
    expect(surface(0)).toBeNull();
    const tops = Array.from({ length: CAN_SIZE }, (_, i) => surface(i + 1)!);
    // Each drop raises the surface (a smaller y is higher).
    for (let i = 1; i < tops.length; i++) expect(tops[i]).toBeLessThan(tops[i - 1]);
  });
});

describe('GardenDone (a weed)', () => {
  it('a weed left in is calm, never a failure', () => {
    const el = show(GardenDone, { end: { kind: 'weed', pulled: false }, onback: () => {} });
    expect(el.textContent).toContain('Zkusíme to příště');
    expect(el.textContent).not.toMatch(/neumíš|chyba|prohrál/);
    let back = 0;
    unmount(app!);
    show(GardenDone, { end: { kind: 'weed', pulled: true }, onback: () => back++ });
    (document.body.querySelector('[data-testid="garden-done-back"]') as HTMLButtonElement).click();
    expect(back).toBe(1);
    expect(document.body.textContent).toContain('Plevel je pryč');
  });
});
