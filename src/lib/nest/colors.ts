/**
 * Recolouring (F6, owner: "everything visible can be recoloured, about 6
 * colours per item, 1 acorn per change, back and forth"). A thing's colours
 * are turns of its own drawing's hue, so every drawing gets six colours that
 * keep its shading and dark lines, and a new drawing needs nothing more. The
 * drawings apply them with an SVG `feColorMatrix` (`HueFilters.svelte`), never
 * a CSS filter on an element (see Common pitfalls: glass). Pure data.
 */
import type { NestItem } from './catalogue.js';

/** Hue turns in degrees: 0 its own colour, then five more around the wheel. */
export const HUES = [0, 60, 120, 180, 240, 300] as const;

/** A colour other than the thing's own (its index in `HUES`). */
export const isHue = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 1 && value < HUES.length;

/** Names for screen readers (the swatches show the thing itself in each colour). */
export const hueName = (hue: number): string => (hue === 0 ? 'Původní barva' : `Barva ${hue + 1}`);

/** Wearables (not the bubbles), friends, decorations and homes can be recoloured. */
export function recolorable(item: NestItem | undefined): boolean {
  if (!item) return false;
  return (
    item.category === 'wear' ||
    item.category === 'friends' ||
    item.category === 'decor' ||
    item.category === 'home'
  );
}

/** The colour of a thing in the nest state (0: its own). */
export const hueOf = (state: { colors: Record<string, number> }, id: string): number =>
  state.colors[id] ?? 0;

/** The SVG filter id of a hue turn under a drawing's own prefix (`HueFilters`). */
export const hueFilter = (uid: string, hue: number): string | undefined =>
  hue > 0 && hue < HUES.length ? `url(#${uid}-hue-${hue})` : undefined;
