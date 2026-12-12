/**
 * The English motif: every word of the shown grade's lessons, written in
 * Baloo 2 on one large tile (SubjectShell). The layout is pseudo-random but
 * seeded by the grade, so a visit always shows the same picture for the same
 * word list (a new word in words.json lays the whole tile out anew). On a phone
 * only part of the tile is in view at once and the slow drift brings the others
 * past.
 */

/** Today's density of the motif: 12 words on a 400 px tile. */
export const WORD_DENSITY = 12 / (400 * 400);
/**
 * The smallest tile; larger when there are more words, never denser. Not a
 * divisor of common widths: at 1280 px the gutters show different words.
 */
export const MIN_WORD_TILE = 1200;
/**
 * The largest tile (the layer is the screen plus a tile each way). More words
 * than fit at today's density: a seeded choice of them, the same on every visit.
 */
export const MAX_WORD_TILE = 1400;
/** How many words the largest tile holds. */
export const MAX_WORDS = Math.floor(WORD_DENSITY * MAX_WORD_TILE ** 2);
/** Font size of the words, in px (like the old drawn words). */
export const WORD_SIZES = [18, 22] as const;
/** The largest turn either way, in degrees, and the smallest (never straight). */
export const WORD_TURN = [4, 16] as const;
/** Free space kept around each word, in px. */
export const WORD_GAP = 16;
/** The words' outline (--motif-text-stroke, 0.75px), rounded up into each word's box. */
const STROKE = 1;

/**
 * Advance widths of Baloo 2 at weight 700, in em (read from the self-hosted
 * font); anything else counts as a wide letter.
 */
// prettier-ignore
const ADVANCE: Record<string, number> = {
  ' ': 0.2, "'": 0.2, '-': 0.362, '.': 0.215, ',': 0.219, '!': 0.286, '?': 0.489,
  '0': 0.6, '1': 0.384, '2': 0.519, '3': 0.515, '4': 0.589, '5': 0.526, '6': 0.556, '7': 0.476, '8': 0.562, '9': 0.557,
  A: 0.619, B: 0.614, C: 0.575, D: 0.663, E: 0.544, F: 0.528, G: 0.658, H: 0.668, I: 0.295, J: 0.406, K: 0.603, L: 0.51, M: 0.793,
  N: 0.674, O: 0.7, P: 0.578, Q: 0.701, R: 0.604, S: 0.544, T: 0.548, U: 0.66, V: 0.622, W: 0.849, X: 0.599, Y: 0.568, Z: 0.559,
  a: 0.533, b: 0.58, c: 0.486, d: 0.577, e: 0.542, f: 0.423, g: 0.558, h: 0.577, i: 0.272, j: 0.276, k: 0.539, l: 0.275, m: 0.84,
  n: 0.575, o: 0.578, p: 0.576, q: 0.577, r: 0.404, s: 0.481, t: 0.391, u: 0.574, v: 0.533, w: 0.776, x: 0.513, y: 0.536, z: 0.478,
};
const WIDE = 0.7;

/** The width of a word in Baloo 2 700 at `size` px. */
export function textWidth(text: string, size: number): number {
  let em = 0;
  for (const ch of text) em += ADVANCE[ch] ?? WIDE;
  return em * size;
}

/** A small seeded generator (a string hash into mulberry32): the same seed, the same numbers. */
export function seededRandom(seed: string): () => number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface PlacedWord {
  text: string;
  /** Centre of the word on the tile. */
  x: number;
  y: number;
  size: number;
  /** Turn in degrees. */
  rotate: number;
  /** The box the turned word (outline included) takes, centred on x, y. */
  w: number;
  h: number;
}

export interface WordMotif {
  tile: number;
  words: PlacedWord[];
}

/** The tile for `count` words: today's density at most, rounded up to 50 px. */
export function wordTile(count: number): number {
  const tile = Math.ceil(Math.sqrt(count / WORD_DENSITY) / 50) * 50;
  return Math.min(MAX_WORD_TILE, Math.max(MIN_WORD_TILE, tile));
}

/** The shortest distance from a to b on a ring of length `tile`. */
const ring = (a: number, b: number, tile: number) => {
  const d = Math.abs(a - b) % tile;
  return Math.min(d, tile - d);
};

/** A shape's place and the box it takes, centred on x, y. */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Whether two placed boxes (and the gap round them) touch, the tile wrapping round. */
export function wordsTouch(a: Box, b: Box, tile: number, gap = WORD_GAP): boolean {
  return (
    ring(a.x, b.x, tile) < (a.w + b.w) / 2 + gap && ring(a.y, b.y, tile) < (a.h + b.h) / 2 + gap
  );
}

function shape(text: string, random: () => number): Omit<PlacedWord, 'x' | 'y'> {
  const size = Math.round(WORD_SIZES[0] + random() * (WORD_SIZES[1] - WORD_SIZES[0]));
  const turn = WORD_TURN[0] + random() * (WORD_TURN[1] - WORD_TURN[0]);
  const rotate = Math.round(random() < 0.5 ? -turn : turn);
  const width = textWidth(text, size) + STROKE * 2;
  const height = size + STROKE * 2;
  const rad = (Math.abs(rotate) * Math.PI) / 180;
  return {
    text,
    size,
    rotate,
    w: Math.ceil(width * Math.cos(rad) + height * Math.sin(rad)),
    h: Math.ceil(width * Math.sin(rad) + height * Math.cos(rad)),
  };
}

/**
 * Shapes (largest first) placed at random spots of a `tile` where none touches
 * another, also across the edges: null when one finds no spot, or with `skip`
 * that shape is left out.
 */
export function scatter<T extends { w: number; h: number }>(
  shapes: readonly T[],
  tile: number,
  random: () => number,
  { gap = WORD_GAP, skip = false } = {},
): (T & Box)[] | null {
  const placed: (T & Box)[] = [];
  for (const s of shapes) {
    let spot: (T & Box) | null = null;
    for (let attempt = 0; attempt < 4000 && !spot; attempt++) {
      const candidate = { ...s, x: Math.round(random() * tile), y: Math.round(random() * tile) };
      if (!placed.some((p) => wordsTouch(p, candidate, tile, gap))) spot = candidate;
    }
    if (spot) placed.push(spot);
    else if (!skip) return null;
  }
  return placed;
}

/** At most `count` of `items`, chosen by `seed`, in their order. */
export function seededSubset<T>(items: readonly T[], count: number, seed: string): T[] {
  if (items.length <= count) return [...items];
  const random = seededRandom(seed);
  const keys = items.map((item, i) => ({ item, i, key: random() }));
  return keys
    .sort((a, b) => a.key - b.key)
    .slice(0, count)
    .sort((a, b) => a.i - b.i)
    .map((k) => k.item);
}

/**
 * Every word once (duplicates dropped, sorted, so content order does not move
 * them; past MAX_WORDS a seeded choice), each with a size, a small turn and a
 * place where it touches no other word, also across the tile's edges. The
 * longest are placed first; if a word finds no place the tile grows by 50 px
 * and the layout starts again, up to MAX_WORD_TILE, where a word without a place
 * is left out.
 */
export function layoutWords(words: readonly string[], seed: string): WordMotif {
  const all = [...new Set(words.map((w) => w.trim()).filter(Boolean))].sort();
  const unique = seededSubset(all, MAX_WORDS, `${seed}:subset`);
  for (let tile = wordTile(unique.length); ; tile += 50) {
    const random = seededRandom(`${seed}:${tile}`);
    const shapes = unique
      .map((text) => shape(text, random))
      .sort((a, b) => b.w * b.h - a.w * a.h || a.text.localeCompare(b.text));
    // On the largest tile a word that finds no spot is left out.
    const placed = scatter(shapes, tile, random, { skip: tile >= MAX_WORD_TILE });
    if (placed) return { tile, words: placed };
  }
}

/**
 * The words to draw on one pattern tile: each word, plus a copy one tile over
 * wherever it crosses an edge, so the pattern joins without a seam.
 */
export function tileCopies<T extends Box>({
  tile,
  words,
}: {
  tile: number;
  words: readonly T[];
}): T[] {
  const out: T[] = [];
  for (const w of words) {
    for (const dx of [-tile, 0, tile]) {
      for (const dy of [-tile, 0, tile]) {
        const x = w.x + dx;
        const y = w.y + dy;
        if (x + w.w / 2 > 0 && x - w.w / 2 < tile && y + w.h / 2 > 0 && y - w.h / 2 < tile) {
          out.push({ ...w, x, y });
        }
      }
    }
  }
  return out;
}

const escape = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** The tile's SVG: one `<text>` per word and copy, centred on its place and turned. */
export function wordMotifSvg(motif: WordMotif): string {
  return tileCopies(motif)
    .map(
      (w) =>
        `<text x="${w.x}" y="${w.y}" font-size="${w.size}" transform="rotate(${w.rotate} ${w.x} ${w.y})">${escape(w.text)}</text>`,
    )
    .join('');
}
