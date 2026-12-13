// @vitest-environment jsdom
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import GardenDone from '#lib/components/GardenDone.svelte';
import { FEEDER_FOODS, VISITORS, type VisitorId } from '#lib/nest/feeder.js';
import { VISITOR_ART } from './art.js';
import PlotPicture from './art/PlotPicture.svelte';
import VisitorPicture from './art/VisitorPicture.svelte';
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
  it('every visitor has its drawing, and every food brings a drawn one', () => {
    for (const id of Object.keys(VISITORS)) expect(VISITOR_ART[id as VisitorId]).toBeDefined();
    for (const food of FEEDER_FOODS) {
      const el = show(VisitorPicture, { id: food.visitor, still: true });
      expect(
        el.querySelector(`[data-visitor="${food.visitor}"] path, [data-visitor] ellipse`),
      ).not.toBeNull();
      unmount(app!);
      app = undefined;
    }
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
          // Its own shape, never the plain plant of a seed the data no longer has.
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

  it('a plant whose seed is gone is still drawn (never taken away)', () => {
    const el = show(PlotPicture, {
      plant: { ...at, seed: 'mandrake', growth: 2, produce: 0, cared: false },
    });
    expect(el.querySelector('svg')!.getAttribute('data-stage')).toBe('grown');
    expect(el.querySelectorAll('path, circle, ellipse').length).toBeGreaterThan(1);
  });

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

describe('GardenDone', () => {
  it('a full can: everything grew', () => {
    const el = show(GardenDone, {
      end: { kind: 'water', drops: 5, waterings: 1, water: 0 },
      onback: () => {},
    });
    expect(el.querySelector('[data-testid="garden-done-title"]')!.textContent).toBe('Zalito! 💧');
  });

  it('some drops: how many more fill the can', () => {
    const el = show(GardenDone, {
      end: { kind: 'water', drops: 3, waterings: 0, water: 3 },
      onback: () => {},
    });
    expect(el.querySelector('[data-testid="garden-done-title"]')!.textContent).toBe(
      'Do konvičky 3 kapky 💧',
    );
    expect(el.querySelector('[data-testid="garden-done-line"]')!.textContent).toBe(
      'Ještě 2 kapky a konvička bude plná.',
    );
  });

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
