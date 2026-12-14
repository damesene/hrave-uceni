import { describe, expect, it } from 'vitest';
import { OWL_ANIMATIONS, SLOTS } from '#lib/owl/owl.js';
import {
  FOOD_ART,
  OWL_ART,
  previewBox,
  SCENE_ART,
  SCENE_SPOTS,
  TRICK_EMOJI,
  wornProps,
} from './art.js';
import { ITEMS, itemPlace, SCENE_SLOTS, WEAR_SLOTS } from './catalogue.js';
import { emptyNest, use } from './state.js';
import { SKY_BEHAVIOURS, type SkyItemId } from '../sky/behaviours.js';

describe('nest drawings', () => {
  it.each(ITEMS.map((i) => [i.id, i] as const))('%s has its drawing', (_, item) => {
    const place = itemPlace(item);
    if (place === 'owl') expect(OWL_ART[item.id]).toBeDefined();
    // A sky is a sky effect (src/lib/sky/behaviours.ts), every other scene thing a drawing.
    if (place === 'scene' && item.category === 'sky')
      expect(SKY_BEHAVIOURS[item.id as SkyItemId]).toBeDefined();
    else if (place === 'scene') expect(SCENE_ART[item.id]).toBeDefined();
    if (place === 'food') expect(FOOD_ART[item.id]).toBeDefined();
    if (item.category === 'tricks') {
      expect(TRICK_EMOJI[item.trick]).toBeDefined();
      expect(OWL_ANIMATIONS).toContain(item.trick);
    }
    if (item.category !== 'tricks')
      expect(previewBox(item.id)).toMatch(/^-?[\d.]+ -?[\d.]+ [\d.]+ [\d.]+$/);
  });

  it('draws nothing that is not in the catalogue', () => {
    const ids = new Set(ITEMS.map((i) => i.id));
    for (const id of [...Object.keys(OWL_ART), ...Object.keys(SCENE_ART), ...Object.keys(FOOD_ART)])
      expect(ids, id).toContain(id);
  });

  it('every wear slot is an owl slot, every scene slot has a spot', () => {
    for (const slot of WEAR_SLOTS) expect(Object.keys(SLOTS)).toContain(slot);
    expect(Object.keys(SCENE_SPOTS).sort()).toEqual([...SCENE_SLOTS].sort());
  });

  it('gives OwlGuide the worn props in their slots', () => {
    const state = emptyNest();
    state.owned.push('crown', 'scarf');
    let next = state;
    for (const id of ['crown', 'scarf']) {
      const r = use(next, id);
      if (r.ok) next = r.state;
    }
    const props = wornProps(next);
    expect(props.map((p) => p.slot).sort()).toEqual(['bubble', 'head', 'neck']);
    expect(props.find((p) => p.slot === 'bubble')?.args).toHaveProperty('glyph');
  });
});
