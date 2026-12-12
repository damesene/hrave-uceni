/**
 * The subject motifs: a very faint pattern on the sky under a subject's menus
 * (SubjectShell), filled with `--subject-motif` at `--motif-opacity`
 * (global.css). English writes every word of the grade's lessons on one large
 * tile (motif-words.ts); Math scatters digits and + − =, Prvouka leaves and
 * flowers, at today's density (10 and 9 shapes per 400 px square) on a 1200 px
 * tile, seeded, so the repeat is far apart and does not read as a grid. Each
 * drifts one tile at MOTIF_SPEED (SubjectShell), so the tile is also the loop's
 * step.
 */
import type { SubjectId } from '#lib/curriculum/types.js';
import { MOTIF_GLYPHS } from '#lib/icons/glyphs.js';
import { layoutWords, scatter, seededRandom, tileCopies, wordMotifSvg } from '#lib/motif-words.js';

/** The old pattern tile, in CSS pixels: the unit of the drift speed and the density. */
export const MOTIF_TILE = 400;

/** How fast every motif drifts: one 400 px tile in 90 s, in px a second. */
export const MOTIF_SPEED = MOTIF_TILE / 90;

/** The drawn motifs' tile (Math, Prvouka): not a divisor of common screen widths. */
export const DRAWN_TILE = 1200;

/** Shapes per 400 px square, as on the old hand-placed tiles. */
export const DRAWN_DENSITY = { math: 10, world: 9 } as const;

/** Free space kept round each drawn shape, in px. */
export const DRAWN_GAP = 24;

/** The outline (--motif-stroke, 0.75px), rounded up into each shape's box. */
const STROKE = 1;

/** The time one tile of `tile` px takes to drift by, in whole seconds. */
export function driftSeconds(tile: number): number {
  return Math.round(tile / MOTIF_SPEED);
}

const f2 = (n: number) => Number(n.toFixed(2));

/** Path data scaled by `s` (every number: the paths have no arcs). */
const scalePath = (d: string, s: number) =>
  d.replace(/-?\d+(?:\.\d+)?/g, (n) => String(f2(Number(n) * s)));

/** The box a w × h shape turned by `deg` takes, with its outline. */
function turnedBox(w: number, h: number, deg: number) {
  const rad = (Math.abs(deg) * Math.PI) / 180;
  const [cw, ch] = [w + STROKE * 2, h + STROKE * 2];
  return {
    w: Math.ceil(cw * Math.cos(rad) + ch * Math.sin(rad)),
    h: Math.ceil(cw * Math.sin(rad) + ch * Math.cos(rad)),
  };
}

/** A drawn shape: its SVG at 0, 0 (scaled, not yet turned), its turn and box. */
interface Shape {
  svg: string;
  rotate: number;
  w: number;
  h: number;
}

const LEAF = 'M0 14C-9 6-8-8 0-14C8-8 9 6 0 14Z';

function leaf(random: () => number): Shape {
  const s = 1 + random() * 0.6;
  const rotate = Math.round(-70 + random() * 140);
  return { svg: `<path d="${scalePath(LEAF, s)}"/>`, rotate, ...turnedBox(14 * s, 28 * s, rotate) };
}

function flower(random: () => number): Shape {
  const s = 0.8 + random() * 0.35;
  const petals = [0, 72, 144, 216, 288].map((a) => {
    const rad = (a * Math.PI) / 180;
    return `<circle cx="${f2(7 * s * Math.cos(rad))}" cy="${f2(7 * s * Math.sin(rad))}" r="${f2(5 * s)}"/>`;
  });
  return { svg: petals.join(''), rotate: 0, ...turnedBox(24 * s, 24 * s, 0) };
}

const MATH_CHARS = Object.keys(MOTIF_GLYPHS);

function glyph(random: () => number): Shape {
  const ch = MATH_CHARS[Math.floor(random() * MATH_CHARS.length)];
  const { d, w, h } = MOTIF_GLYPHS[ch];
  const s = (24 + random() * 16) / 100;
  // Signs stay level, digits lean a little.
  const rotate = /\d/.test(ch) ? Math.round(-12 + random() * 24) : 0;
  return { svg: `<path d="${scalePath(d, s)}"/>`, rotate, ...turnedBox(w * s, h * s, rotate) };
}

/**
 * A drawn motif: `DRAWN_DENSITY` shapes per 400 px square on a DRAWN_TILE tile,
 * placed by a seeded scatter (no two within DRAWN_GAP, across the edges too),
 * a shape crossing an edge drawn on both sides.
 */
export function drawnMotif(subject: Exclude<SubjectId, 'english'>): { tile: number; svg: string } {
  const random = seededRandom(`motif:${subject}`);
  const count = Math.round(DRAWN_DENSITY[subject] * (DRAWN_TILE / MOTIF_TILE) ** 2);
  const make = subject === 'math' ? glyph : (r: () => number) => (r() < 0.5 ? leaf(r) : flower(r));
  const shapes = Array.from({ length: count }, () => make(random)).sort(
    (a, b) => b.w * b.h - a.w * a.h,
  );
  const placed = scatter(shapes, DRAWN_TILE, random, { gap: DRAWN_GAP, skip: true }) ?? [];
  const svg = tileCopies({ tile: DRAWN_TILE, words: placed })
    .map((p) => `<g transform="translate(${p.x} ${p.y}) rotate(${p.rotate})">${p.svg}</g>`)
    .join('');
  return { tile: DRAWN_TILE, svg };
}

const drawn = new Map<string, { tile: number; svg: string }>();

/** The drawn motifs, laid out once. */
export const MOTIFS: Record<Exclude<SubjectId, 'english'>, () => { tile: number; svg: string }> = {
  math: () => cached('math'),
  world: () => cached('world'),
};

function cached(subject: Exclude<SubjectId, 'english'>) {
  if (!drawn.has(subject)) drawn.set(subject, drawnMotif(subject));
  return drawn.get(subject)!;
}

/**
 * A subject's motif: its tile size and SVG. English lays out `words` (seeded by
 * `seed`, the grade); with no words yet (the shell while a subject loads) its
 * tile is empty.
 */
export function subjectMotif(
  subject: SubjectId,
  words: readonly string[],
  seed: string,
): { tile: number; svg: string } {
  if (subject !== 'english') return MOTIFS[subject]();
  if (words.length === 0) return { tile: MOTIF_TILE, svg: '' };
  const motif = layoutWords(words, seed);
  return { tile: motif.tile, svg: wordMotifSvg(motif) };
}
