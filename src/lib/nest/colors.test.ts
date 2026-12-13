import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { CATEGORIES, ITEMS } from './catalogue.js';
import { HUES, hueFilter, isHue, RECOLORABLE, recolorable } from './colors.js';
import { getSpell, SPELL_IDS, SPELLS } from './spells.js';

const source = (file: string) =>
  readFileSync(fileURLToPath(new URL(file, import.meta.url)), 'utf8');

describe('colours (F6)', () => {
  it('has about six colours, the first its own', () => {
    expect(HUES).toHaveLength(6);
    expect(HUES[0]).toBe(0);
    expect(isHue(0)).toBe(false);
    expect(isHue(5)).toBe(true);
    expect(hueFilter('x', 0)).toBeUndefined();
    expect(hueFilter('x', 3)).toBe('url(#x-hue-3)');
  });

  it('recolours whole categories that exist, never food, tricks, bubbles or skies', () => {
    const ids = CATEGORIES.map((c) => c.id);
    for (const category of RECOLORABLE) expect(ids).toContain(category);
    for (const category of ['food', 'tricks', 'bubbles', 'sky'] as const)
      expect(RECOLORABLE.has(category)).toBe(false);
    // Every thing of such a category, so a new one takes colours by itself.
    for (const item of ITEMS) expect(recolorable(item)).toBe(RECOLORABLE.has(item.category));
  });

  it('every drawing that shows a recoloured thing applies the filter', () => {
    for (const file of ['../components/OwlGuide.svelte', '../components/NestScene.svelte'])
      expect(source(file)).toMatch(/hueFilter\(/);
    expect(source('./art/ItemPicture.svelte')).toMatch(/hueFilter\(/);
  });
});

describe('spells for the day (F6)', () => {
  it('has a name, an accusative and an emoji for each, in order', () => {
    expect(SPELLS.map((s) => s.id)).toEqual([...SPELL_IDS]);
    for (const id of SPELL_IDS) {
      const spell = getSpell(id)!;
      expect(spell.name.length).toBeGreaterThan(1);
      expect(spell.accusative.length).toBeGreaterThan(1);
      expect(spell.emoji.length).toBeGreaterThan(0);
    }
  });

  it('draws every spell, with its motion on `.move` only', () => {
    const art = source('./art/Spells.svelte');
    for (const id of SPELL_IDS) expect(art, id).toContain(`has('${id}')`);
    // Motion only through `.move` rules, so `still` and reduced motion hold it.
    const animated = [...art.matchAll(/([^\n{}]+)\{\s*animation:/g)].map((m) => m[1].trim());
    for (const selector of animated) expect(selector).toMatch(/\.move$/);
  });
});
