/**
 * The seeded layout of a sky effect (`SKY_BEHAVIOURS`) in a box: the nest
 * scene's sky or the whole sky of the owl's world. Pure: the same box,
 * behaviour, boxes to keep clear and seed always give the same picture (the
 * seed is the effect's id, so a visit always looks the same).
 *
 * A scatter's pieces are spread by best-candidate sampling: each new piece
 * takes, of a few random places that fit, the one farthest from those
 * already placed, so they keep apart without a grid. A place fits when the
 * piece, with all its motion (`reach`), stays inside the box, above the
 * horizon and off every clear box. Each piece gets its own size, turn,
 * colour, and its motion's duration, delay (negative: already under way),
 * amplitude and direction, so nothing moves in step.
 */
import { seededRandom } from '../motif-words.js';
import {
  PIECE_RADIUS,
  SKY_BEHAVIOURS,
  type Motion,
  type PieceId,
  type Scatter,
  type SkyBehaviour,
  type SkyEffectId,
  type Span,
} from './behaviours.js';

/** A box in the drawing's units. */
export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * A sky to draw into: its top left (`x`, `y`), `width`, the `horizon` (the
 * sky's lower edge, in the same units) and `scale` (drawing units per piece
 * unit: 1 in the nest scene, smaller in the world).
 */
export interface SkyBox {
  x: number;
  y: number;
  width: number;
  horizon: number;
  scale: number;
}

/** One drawn piece and its motion. */
export interface SkyInstance {
  piece: PieceId;
  motion: Motion;
  /** A scattered piece's centre; a span's top left. */
  x: number;
  y: number;
  /** A span's size (0 for a scattered piece). */
  width: number;
  height: number;
  /** Drawing units per piece unit. */
  scale: number;
  /** Degrees. */
  rotate: number;
  color: string;
  colors: readonly string[];
  /** Its number in its layer (a span's strand). */
  index: number;
  /** How many in its layer. */
  count: number;
  /** Seconds per cycle. */
  duration: number;
  /** Seconds, negative: the cycle is already under way. */
  delay: number;
  /** Drawing units for a moving motion, an opacity for `twinkle` and `shimmer`. */
  amplitude: number;
  /** Which way it sways. */
  dir: 1 | -1;
  /** 0 to 1, for a piece that varies its own shape (a veil's waves). */
  phase: number;
}

/** Motions whose amplitude is a distance (scaled with the box), not an opacity. */
const MOVING: ReadonlySet<Motion> = new Set(['fall', 'float', 'drift', 'rise', 'bob', 'wave']);

/**
 * How far a motion of amplitude `a` takes a piece from where it stands
 * (drawing units); `SkyEffect.svelte`'s keyframes stay within it.
 */
export function reach(motion: Motion, a: number): { side: number; up: number; down: number } {
  switch (motion) {
    case 'fall':
      return { side: a * 0.3, up: 0, down: a };
    case 'float':
      return { side: a * 0.4, up: 0, down: a };
    case 'drift':
      return { side: a, up: a, down: 0 };
    case 'rise':
      return { side: a * 0.25, up: a, down: 0 };
    case 'bob':
      return { side: a * 0.2, up: a, down: 0 };
    default:
      return { side: 0, up: 0, down: 0 };
  }
}

/** A burst grows a little past its size as it fades. */
const OVERSHOOT: Partial<Record<Motion, number>> = { burst: 1.1 };

/** The band of the sky a behaviour may use (drawing units). */
export function bandOf(box: SkyBox, b: SkyBehaviour): Box {
  const h = box.horizon - box.y;
  const top = box.y + b.band[0] * h;
  return { x: box.x, y: top, width: box.width, height: (b.band[1] - b.band[0]) * h };
}

/** How many pieces a scatter puts in a box: `density` per 100 × 100 piece units of its band. */
export function scatterCount(box: SkyBox, b: Scatter): number {
  const band = bandOf(box, b);
  const unit = 100 * box.scale;
  const n = Math.round((b.density * band.width * band.height) / (unit * unit));
  return Math.max(1, Math.min(b.max ?? Infinity, n));
}

const between = (r: () => number, [lo, hi]: readonly [number, number]) => lo + r() * (hi - lo);
const overlaps = (a: Box, b: Box) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** A piece's box with all its motion. */
export function envelope(i: SkyInstance): Box {
  const r = PIECE_RADIUS[i.piece] * i.scale * (OVERSHOOT[i.motion] ?? 1);
  const m = MOVING.has(i.motion) ? reach(i.motion, i.amplitude) : { side: 0, up: 0, down: 0 };
  return {
    x: i.x - r - m.side,
    y: i.y - r - m.up,
    width: 2 * (r + m.side),
    height: 2 * r + m.up + m.down,
  };
}

/** The motion and look drawn for one instance. */
function draw(
  r: () => number,
  box: SkyBox,
  b: SkyBehaviour,
): Pick<SkyInstance, 'duration' | 'delay' | 'amplitude' | 'dir' | 'phase' | 'color'> {
  const duration = between(r, b.speed);
  const amp = between(r, b.amplitude);
  return {
    duration: round(duration),
    delay: round(-r() * duration),
    amplitude: round(MOVING.has(b.motion) ? amp * box.scale : amp),
    dir: r() < 0.5 ? -1 : 1,
    phase: round(r()),
    color: b.colors[Math.floor(r() * b.colors.length)]!,
  };
}

const round = (n: number) => Math.round(n * 100) / 100;

function scatter(box: SkyBox, b: Scatter, r: () => number, clear: readonly Box[]): SkyInstance[] {
  const band = bandOf(box, b);
  const count = scatterCount(box, b);
  const fits = (i: SkyInstance) => {
    const e = envelope(i);
    return (
      e.x >= box.x &&
      e.x + e.width <= box.x + box.width &&
      e.y >= box.y &&
      e.y + e.height <= box.horizon &&
      clear.every((c) => !overlaps(e, c))
    );
  };
  const candidate = (index: number): SkyInstance | null => {
    for (let tries = 0; tries < 30; tries++) {
      const i: SkyInstance = {
        piece: b.piece,
        motion: b.motion,
        x: round(band.x + r() * band.width),
        y: round(band.y + r() * band.height),
        width: 0,
        height: 0,
        scale: round(between(r, b.size) * box.scale),
        rotate: b.spin ? Math.round(between(r, b.spin)) : 0,
        colors: b.colors,
        index,
        count,
        ...draw(r, box, b),
      };
      if (fits(i)) return i;
    }
    return null;
  };
  const placed: SkyInstance[] = [];
  for (let n = 0; n < count; n++) {
    let best: SkyInstance | null = null;
    let far = -1;
    for (let k = 0; k < 12; k++) {
      const c = candidate(n);
      if (!c) continue;
      const d = Math.min(Infinity, ...placed.map((p) => Math.hypot(p.x - c.x, p.y - c.y)));
      if (d > far) [best, far] = [c, d];
    }
    if (!best) break;
    placed.push(best);
  }
  return placed.map((p, index) => ({ ...p, index, count: placed.length }));
}

function span(box: SkyBox, b: Span, r: () => number): SkyInstance[] {
  const band = bandOf(box, b);
  const inset = (b.inset ?? 0) * box.width;
  return Array.from({ length: b.strands }, (_, index) => ({
    piece: b.piece,
    motion: b.motion,
    x: round(band.x + inset),
    y: round(band.y),
    width: round(band.width - 2 * inset),
    height: round(band.height),
    scale: box.scale,
    rotate: 0,
    colors: b.colors,
    index,
    count: b.strands,
    ...draw(r, box, b),
    color: b.colors[index % b.colors.length]!,
  }));
}

/**
 * One behaviour's pieces in a box. `clear`: boxes no scattered piece may
 * reach (what takes a tap); a span covers its band whole, under or over them.
 */
export function layoutSky(
  box: SkyBox,
  behaviour: SkyBehaviour,
  seed: string,
  clear: readonly Box[] = [],
): SkyInstance[] {
  const r = seededRandom(seed);
  return behaviour.kind === 'span' ? span(box, behaviour, r) : scatter(box, behaviour, r, clear);
}

/** Every layer of an effect in a box, seeded by the effect's id. */
export function layoutEffect(
  effect: SkyEffectId,
  box: SkyBox,
  clear: readonly Box[] = [],
): SkyInstance[][] {
  return SKY_BEHAVIOURS[effect].map((b, i) => layoutSky(box, b, `${effect}:${i}`, clear));
}
