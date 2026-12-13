/**
 * The owl guide as data (OwlGuide.svelte draws it): poses, the slots props sit
 * in, and the outfit of each subject and each medal.
 *
 * - A **pose** says how the owl looks: its eyes, wings, beak, blush, where it
 *   looks and which animations run (classes on the root: blink, bob, wave).
 * - A **slot** is an anchor in the owl's 200 × 220 coordinate system and a
 *   layer: `behind` the body, in its `hand` (in front of the body, under the
 *   wings) or in `front` of everything. A prop is a small Svelte component
 *   (src/lib/owl/props/) drawn around its slot's anchor (0, 0), in the owl's
 *   units, so it scales and stays in place with the owl.
 * - An **outfit** is a pose change plus the props for a subject or a medal.
 *   A new subject needs one prop file per prop and one entry in OWL_SUBJECTS.
 */
import type { Component } from 'svelte';
import type { SubjectId } from '#lib/curriculum/types.js';
import type { Reaction } from '#lib/data/scoring.js';
import Abacus from './props/Abacus.svelte';
import HelloBubble from './props/HelloBubble.svelte';
import Bus from './props/Bus.svelte';
import FlagGround from './props/FlagGround.svelte';
import GoldSparks from './props/GoldSparks.svelte';
import Heart from './props/Heart.svelte';
import Ladybird from './props/Ladybird.svelte';
import Leaf from './props/Leaf.svelte';
import Magnifier from './props/Magnifier.svelte';
import MathBubble from './props/MathBubble.svelte';
import RulerTriangle from './props/RulerTriangle.svelte';
import SilverSparks from './props/SilverSparks.svelte';

/** `smile`: closed happy arcs; `half`: lids half down, a gentle smile. */
export type Eyes = 'open' | 'smile' | 'half';
/** Wing positions, turned at the shoulder (see WING_ANGLES). */
export type Wing = 'rest' | 'hold' | 'out' | 'raise' | 'up';
export type Mouth = 'closed' | 'open';
/** Animations: classes on the root (`anim-blink` ...), stopped by reduced motion. */
export type OwlAnimation =
  'blink' | 'bob' | 'wave' | 'wink' | 'dance' | 'hoot' | 'spin' | 'eat' | 'hop' | 'flap';

/** Every animation (OwlGuide.svelte.test.ts checks each has its `.anim-<name>` rule). */
export const OWL_ANIMATIONS: readonly OwlAnimation[] = [
  'blink',
  'bob',
  'wave',
  'wink',
  'dance',
  'hoot',
  'spin',
  'eat',
  'hop',
  'flap',
];

export interface Pose {
  eyes: Eyes;
  /** Left and right wing. */
  wings: [Wing, Wing];
  mouth: Mouth;
  blush: boolean;
  /** Where the pupils look (owl units, a few at most). */
  look: [number, number];
  animations: OwlAnimation[];
}

/** Degrees a wing turns up from resting (the right wing mirrors). */
export const WING_ANGLES: Record<Wing, number> = {
  rest: 0,
  hold: -22,
  out: 55,
  raise: 100,
  up: 145,
};

export const SLOTS = {
  /** On the grass by the left foot. */
  ground: { x: 36, y: 200, layer: 'behind' },
  /** Held in front of the belly, the wings over its edges. */
  hand: { x: 100, y: 160, layer: 'hand' },
  /** On top of the head, between the tufts. */
  head: { x: 100, y: 55, layer: 'front' },
  /** Right of the head, where a raised right wing reaches. */
  beside: { x: 164, y: 100, layer: 'front' },
  /** A speech bubble up and to the right. */
  bubble: { x: 170, y: 32, layer: 'front' },
  /** The middle of the owl, for things all round it (sparkles). */
  around: { x: 100, y: 110, layer: 'front' },
  /** Between the eyes, for glasses (the nest). */
  eyes: { x: 100, y: 90, layer: 'front' },
  /** Under the head, for a scarf or a bow: the head covers its top, the wings its ends. */
  neck: { x: 100, y: 128, layer: 'hand' },
  /** Behind the body, for a backpack or a cape. */
  back: { x: 100, y: 130, layer: 'behind' },
} as const;
export type Slot = keyof typeof SLOTS;

/**
 * Slots kept for a subject's marker (owner): every subject's outfit has a prop
 * in one of them and no shop item uses them, so the subject reads whatever
 * the owl wears (owl.test.ts).
 */
export const MARKER_SLOTS: readonly Slot[] = ['ground', 'beside'];
export type Layer = (typeof SLOTS)[Slot]['layer'];

export interface OwlProp {
  slot: Slot;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- each prop's own props
  prop: Component<any>;
  /** Props for the drawing (a bubble's text). */
  args?: Record<string, unknown>;
  /** A colour chosen in the nest (src/lib/nest/colors.ts; 0 or none: its own). */
  hue?: number;
}

export interface Outfit {
  pose: Partial<Pose>;
  props: OwlProp[];
}

export const BASE_POSE: Pose = {
  eyes: 'open',
  wings: ['rest', 'rest'],
  mouth: 'closed',
  blush: false,
  look: [0, 0],
  animations: ['blink', 'bob'],
};

/**
 * What the owl carries on each subject's menu. Every subject has one, with a
 * marker in a `MARKER_SLOTS` slot (owl.test.ts).
 */
export const OWL_SUBJECTS: Record<SubjectId, Outfit> = {
  english: {
    pose: { wings: ['hold', 'hold'], look: [2, -2] },
    props: [
      { slot: 'hand', prop: Bus },
      { slot: 'ground', prop: FlagGround },
      { slot: 'bubble', prop: HelloBubble },
    ],
  },
  math: {
    pose: { wings: ['hold', 'hold'], look: [0, 3] },
    props: [
      { slot: 'hand', prop: Abacus },
      { slot: 'ground', prop: RulerTriangle },
      { slot: 'bubble', prop: MathBubble },
    ],
  },
  world: {
    pose: { wings: ['rest', 'raise'], look: [-5, 4], blush: true },
    props: [
      { slot: 'ground', prop: Ladybird },
      { slot: 'head', prop: Leaf },
      { slot: 'beside', prop: Magnifier },
    ],
  },
};

/** How the owl reacts to a medal on the done screen. */
export const OWL_REACTIONS: Record<Reaction, Outfit> = {
  gold: {
    pose: {
      eyes: 'smile',
      wings: ['up', 'up'],
      mouth: 'open',
      blush: true,
      animations: ['bob', 'wave'],
    },
    props: [{ slot: 'around', prop: GoldSparks }],
  },
  silver: {
    pose: { wings: ['out', 'out'], blush: true, look: [0, -3] },
    props: [{ slot: 'around', prop: SilverSparks }],
  },
  bronze: {
    pose: { eyes: 'half', wings: ['rest', 'up'], blush: true, look: [0, 1] },
    props: [{ slot: 'beside', prop: Heart }],
  },
};

/**
 * The owl for a subject's menu, a medal, or neither (the 404 page, an empty
 * grade). `worn` are the nest's things (src/lib/nest/art.ts, `wornProps`):
 * each takes its slot, the outfit's props keep the other slots.
 */
export function owlOutfit(look: {
  subject?: SubjectId;
  reaction?: Reaction;
  worn?: readonly OwlProp[];
}): {
  pose: Pose;
  props: OwlProp[];
} {
  const outfit = look.reaction
    ? OWL_REACTIONS[look.reaction]
    : look.subject
      ? OWL_SUBJECTS[look.subject]
      : { pose: {}, props: [] };
  const worn = look.worn ?? [];
  const taken = new Set(worn.map((p) => p.slot));
  return {
    pose: { ...BASE_POSE, ...outfit.pose },
    props: [...outfit.props.filter((p) => !taken.has(p.slot)), ...worn],
  };
}
