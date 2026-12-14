/**
 * The pieces of the sky effects, by id: one small drawing each, cut from the
 * nest's drawings (flat fills, dark inks as `var(--icon-ink-*, #hex)`). A
 * scattered piece is drawn in piece units around (0, 0) within its
 * `PIECE_RADIUS`; a span's piece draws itself into its `width` × `height`.
 * Every piece gets the instance (`SkyInstance`) and uses what it needs.
 */
import type { Component } from 'svelte';
import type { PieceId } from './behaviours.js';
import AuroraVeil from './pieces/AuroraVeil.svelte';
import Balloon from './pieces/Balloon.svelte';
import Bubble from './pieces/Bubble.svelte';
import Burst from './pieces/Burst.svelte';
import Confetti from './pieces/Confetti.svelte';
import Firefly from './pieces/Firefly.svelte';
import Flake from './pieces/Flake.svelte';
import Leaf from './pieces/Leaf.svelte';
import RainbowBand from './pieces/RainbowBand.svelte';
import Star from './pieces/Star.svelte';

/* eslint-disable @typescript-eslint/no-explicit-any -- each piece takes what it needs of the instance */
export const PIECES: Record<PieceId, Component<any>> = {
  star: Star,
  leaf: Leaf,
  flake: Flake,
  firefly: Firefly,
  bubble: Bubble,
  balloon: Balloon,
  confetti: Confetti,
  burst: Burst,
  'rainbow-band': RainbowBand,
  'aurora-veil': AuroraVeil,
};
