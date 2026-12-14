/**
 * What the sky effects do (owner, 2026-12-14): every spell (`SPELL_IDS`) and
 * every sky item got in the nest (category `sky`) declares its behaviour as
 * plain data, and one renderer (`SkyEffect.svelte`) draws any of them into
 * any box: the nest scene's sky and the whole sky of the owl's world. An
 * effect is one or more layers, each a behaviour over one piece (a small
 * drawing in `src/lib/sky/pieces/`, `PIECES`):
 *
 * - `scatter`: many copies of the piece spread over a band of the sky by the
 *   seeded layout (`layoutSky` in `layout.ts`), `density` of them per 100 ×
 *   100 piece units of the band, each with its own size, turn, colour and
 *   motion (delay, duration, amplitude, direction).
 * - `span`: one piece across the whole band, in `strands` (the rainbow's
 *   bands, the aurora's veils), each strand moving on its own.
 *
 * Plain data, no Svelte, so the layout and its tests run anywhere.
 * `behaviours.test.ts` fails on a spell or a sky item without a behaviour or
 * a piece.
 */
import type { SpellId } from '../nest/spells.js';

/** The sky items got in the nest (category `sky` in the catalogue). */
export const SKY_ITEM_IDS = [
  'sky-stars',
  'sky-leaves',
  'sky-snow',
  'sky-fireflies',
  'sky-aurora',
] as const;
export type SkyItemId = (typeof SKY_ITEM_IDS)[number];
export const isSkyItem = (id: unknown): id is SkyItemId =>
  typeof id === 'string' && (SKY_ITEM_IDS as readonly string[]).includes(id);
/** Anything the renderer draws: a spell or a sky item. */
export type SkyEffectId = SpellId | SkyItemId;

export const PIECE_IDS = [
  'star',
  'leaf',
  'flake',
  'firefly',
  'bubble',
  'balloon',
  'confetti',
  'burst',
  'rainbow-band',
  'aurora-veil',
] as const;
export type PieceId = (typeof PIECE_IDS)[number];

/**
 * How far a scattered piece reaches from its centre at size 1, in piece units
 * (its drawing's radius, the balloon's string included), so the layout keeps
 * it above the horizon and off what takes a tap.
 */
export const PIECE_RADIUS: Record<PieceId, number> = {
  star: 7,
  leaf: 7,
  flake: 4.5,
  firefly: 7,
  bubble: 8,
  balloon: 30,
  confetti: 3.5,
  burst: 26,
  'rainbow-band': 0,
  'aurora-veil': 0,
};

/**
 * The motions (`SkyEffect.svelte` has one keyframe rule each, on `.move`, so
 * reduced motion and `still` show the piece where the layout put it, whole):
 * `twinkle` and `shimmer` dim and come back (amplitude: the opacity taken),
 * `fall` drifts down and fades at both ends (snow, confetti), `float` falls
 * turning (leaves), `drift` wanders and glows (fireflies), `rise` goes up
 * and fades (bubbles), `bob` sways up and down (balloons), `burst` pops out
 * and fades (fireworks: seen part of its cycle only, so bursts come at
 * different times and places), `wave` sways sideways (the aurora). The
 * amplitude of the moving ones is in piece units (scaled with the box).
 */
export const MOTIONS = [
  'none',
  'twinkle',
  'shimmer',
  'fall',
  'float',
  'drift',
  'rise',
  'bob',
  'burst',
  'wave',
] as const;
export type Motion = (typeof MOTIONS)[number];

type Range = readonly [number, number];

interface Common {
  piece: PieceId;
  motion: Motion;
  /** Seconds per cycle, drawn per instance. */
  speed: Range;
  /** The motion's size, drawn per instance (see `MOTIONS`). */
  amplitude: Range;
  /** Colours drawn per instance; a piece may use the whole list (a burst's rays). */
  colors: readonly string[];
  /** Where in the sky, as shares of its height from the top (0) to the horizon (1). */
  band: Range;
}

export interface Scatter extends Common {
  kind: 'scatter';
  /** Pieces per 100 × 100 piece units of the band. */
  density: number;
  /** The piece's scale, drawn per instance. */
  size: Range;
  /** A turn in degrees, drawn per instance (none: upright). */
  spin?: Range;
  /** At most this many in one box. */
  max?: number;
}

export interface Span extends Common {
  kind: 'span';
  /** How many strands (each one instance with its own motion). */
  strands: number;
  /** Share of the box's width left free at each side. */
  inset?: number;
}

export type SkyBehaviour = Scatter | Span;

const FESTIVE = ['#ef4444', '#f59e0b', '#facc15', '#22c55e', '#3b82f6', '#a855f7', '#ec4899'];

/** Every spell and sky item, its layers in drawing order. */
export const SKY_BEHAVIOURS: Record<SkyEffectId, readonly SkyBehaviour[]> = {
  'sky-stars': [
    {
      kind: 'scatter',
      piece: 'star',
      density: 2,
      size: [0.6, 1.25],
      band: [0.05, 0.85],
      motion: 'twinkle',
      speed: [1.8, 3.6],
      amplitude: [0.45, 0.8],
      colors: ['#facc15', '#fde047'],
    },
  ],
  'sky-leaves': [
    {
      kind: 'scatter',
      piece: 'leaf',
      density: 1.8,
      size: [0.85, 1.3],
      spin: [0, 360],
      band: [0.05, 0.8],
      motion: 'float',
      speed: [4.5, 8],
      amplitude: [14, 30],
      colors: ['#f97316', '#ef4444', '#facc15', '#d97706'],
    },
  ],
  'sky-snow': [
    {
      kind: 'scatter',
      piece: 'flake',
      density: 2.6,
      size: [0.7, 1.35],
      band: [0, 0.8],
      motion: 'fall',
      speed: [5, 9],
      amplitude: [14, 30],
      colors: ['#ffffff'],
    },
  ],
  'sky-fireflies': [
    {
      kind: 'scatter',
      piece: 'firefly',
      density: 2,
      size: [0.75, 1.15],
      band: [0.3, 0.95],
      motion: 'drift',
      speed: [3.2, 6],
      amplitude: [6, 12],
      colors: ['#facc15'],
    },
  ],
  'sky-aurora': [
    {
      kind: 'span',
      piece: 'aurora-veil',
      strands: 3,
      band: [0.02, 0.6],
      motion: 'wave',
      speed: [7, 11],
      amplitude: [8, 16],
      colors: ['#c084fc', '#34d399', '#22d3ee'],
    },
  ],
  fireworks: [
    {
      kind: 'scatter',
      piece: 'burst',
      density: 0.9,
      size: [0.7, 1.2],
      spin: [0, 36],
      band: [0.12, 0.5],
      motion: 'burst',
      speed: [3.2, 6],
      amplitude: [0, 0],
      colors: FESTIVE,
    },
  ],
  bubbles: [
    {
      kind: 'scatter',
      piece: 'bubble',
      density: 1.4,
      size: [0.65, 1.3],
      band: [0.35, 0.95],
      motion: 'rise',
      speed: [3.5, 6.5],
      amplitude: [18, 34],
      colors: ['#bae6fd'],
    },
  ],
  balloons: [
    {
      kind: 'scatter',
      piece: 'balloon',
      density: 0.8,
      size: [0.8, 1.1],
      spin: [-8, 8],
      band: [0.15, 0.6],
      motion: 'bob',
      speed: [3, 4.8],
      amplitude: [5, 10],
      colors: ['#ef4444', '#3b82f6', '#facc15', '#22c55e', '#a855f7'],
    },
  ],
  confetti: [
    {
      kind: 'scatter',
      piece: 'confetti',
      density: 4.5,
      size: [0.9, 1.35],
      spin: [0, 180],
      band: [0, 0.75],
      motion: 'fall',
      speed: [2.6, 4.4],
      amplitude: [8, 16],
      colors: FESTIVE,
      max: 100,
    },
  ],
  rainbow: [
    {
      kind: 'span',
      piece: 'rainbow-band',
      strands: 6,
      inset: 0.075,
      band: [0.05, 1],
      motion: 'shimmer',
      speed: [3.5, 5],
      amplitude: [0.3, 0.45],
      colors: ['#ef4444', '#f59e0b', '#facc15', '#22c55e', '#3b82f6', '#a855f7'],
    },
  ],
};
