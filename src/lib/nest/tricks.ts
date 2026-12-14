/**
 * The owl's tricks as a show (owner, round 2): each trick is a little act of
 * `TRICK_MS`: the owl's motion (an `OwlAnimation` of the same name, drawn by
 * OwlGuide), a pose held while it plays (also the still picture with reduced
 * motion), particles around her, a sound and a shout. Data only; the
 * particles and the shout are drawn by `TrickShow.svelte`.
 */
import type { Effect } from '../audio/effects.js';
import type { Pose } from '../owl/owl.js';
import { getItem, type TrickName } from './catalogue.js';

export { MAX_ACTIVE_TRICKS } from './catalogue.js';

/** How long one trick shows (the motion, the particles, the shout). */
export const TRICK_MS = 1800;

export type Particle = 'hearts' | 'sparkles' | 'notes' | 'stars' | 'rings';

export interface TrickShow {
  effect: Effect;
  particle: Particle;
  /** Key of the shout's glyph path (`TRICK_SHOUTS` in glyphs.ts) and its words. */
  shout: TrickName;
  words: string;
  /** The pose while the trick plays: with reduced motion, all that shows besides the particles. */
  pose: Partial<Pose>;
}

export const TRICKS: Record<TrickName, TrickShow> = {
  wave: {
    effect: 'cheer',
    particle: 'hearts',
    shout: 'wave',
    words: 'Hurá!',
    pose: {
      eyes: 'smile',
      mouth: 'open',
      blush: true,
      wings: ['raise', 'up'],
      animations: ['hop', 'flap'],
    },
  },
  wink: {
    effect: 'twinkle',
    particle: 'sparkles',
    shout: 'wink',
    words: 'Mrk!',
    pose: { blush: true, wings: ['hold', 'out'], animations: [] },
  },
  dance: {
    effect: 'boogie',
    particle: 'notes',
    shout: 'dance',
    words: 'Hopsa!',
    pose: { eyes: 'smile', mouth: 'open', wings: ['out', 'out'], animations: ['flap'] },
  },
  hoot: {
    effect: 'hoot',
    particle: 'rings',
    shout: 'hoot',
    words: 'Húú!',
    pose: { mouth: 'open', wings: ['raise', 'raise'], animations: [] },
  },
  spin: {
    effect: 'whirl',
    particle: 'stars',
    shout: 'spin',
    words: 'Tadá!',
    pose: { eyes: 'smile', mouth: 'open', blush: true, wings: ['up', 'up'], animations: ['flap'] },
  },
};

export const isTrick = (name: string | null | undefined): name is TrickName =>
  !!name && Object.hasOwn(TRICKS, name);

/** The tricks of the active trick ids (`NestState.tricks`), in their order; unknown ids left out. */
export function activeTricks(ids: readonly string[]): TrickName[] {
  return ids.flatMap((id) => {
    const item = getItem(id);
    return item?.category === 'tricks' ? [item.trick] : [];
  });
}

/**
 * The trick the owl shows in the world when her tree comes into view, the
 * `arrival`-th time on the page (0 the first): her active tricks in turn, as
 * a tap on her in the nest plays them, so coming back shows the next one.
 * The starter wave counts like any other; no active trick, none.
 */
export function arrivalTrick(active: readonly TrickName[], arrival: number): TrickName | null {
  return active.length ? active[arrival % active.length]! : null;
}
