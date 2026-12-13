/**
 * Recolouring (F6, owner: "everything visible can be recoloured, about 6
 * colours per item, 1 acorn per change, back and forth"). A thing's colours
 * are turns of its own drawing's hue, so every drawing gets six colours that
 * keep its shading and dark lines, and a new drawing needs nothing more. The
 * drawings apply them with an SVG `feColorMatrix` (`HueFilters.svelte`), never
 * a CSS filter on an element (see Common pitfalls: glass). Pure data.
 */
import type { CategoryId, NestItem } from './catalogue.js';

/** Hue turns in degrees: 0 its own colour, then five more around the wheel. */
export const HUES = [0, 60, 120, 180, 240, 300] as const;

/** A colour stored for a thing: one other than its own (its index in `HUES`, 1 to 5). */
export const isHue = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 1 && value < HUES.length;

/** Names for screen readers (the swatches show the thing itself in each colour). */
export const hueName = (hue: number): string => (hue === 0 ? 'Původní barva' : `Barva ${hue + 1}`);

/**
 * The categories whose things can be recoloured: wearables (not the bubbles,
 * which are text), friends, decorations and homes. A drawing in one of them
 * is drawn inside the filter's group, so it takes every colour as it is.
 */
export const RECOLORABLE: ReadonlySet<CategoryId> = new Set(['wear', 'friends', 'decor', 'home']);

export const recolorable = (item: NestItem | undefined): boolean =>
  !!item && RECOLORABLE.has(item.category);

/** The colour of a thing in the nest state (0: its own). */
export const hueOf = (state: { colors: Record<string, number> }, id: string): number =>
  state.colors[id] ?? 0;

/** The SVG filter id of a hue turn under a drawing's own prefix (`HueFilters`). */
export const hueFilter = (uid: string, hue: number): string | undefined =>
  hue > 0 && hue < HUES.length ? `url(#${uid}-hue-${hue})` : undefined;
