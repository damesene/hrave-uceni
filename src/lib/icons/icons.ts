/**
 * The app's own icon set: one round picture per subject, game and variant, in
 * place of emoji. Every icon is drawn on a 64 × 64 grid: a disc in its
 * subject's colour (`--icon-bg-<subject>`, muted in the dark themes), one clear
 * object with flat fills, a thin rim (`--icon-rim`) and, in the dark themes, a
 * faint veil over the drawing (`--icon-veil`). Text inside an icon is a path
 * (glyphs.ts), never a font. `Icon.svelte` renders them; the registry
 * (`games.ts`) names one per subject, game and variant.
 */
import type { SubjectId } from '#lib/curriculum/types.js';
import { EN_A, EN_B, EN_C, LEARN_A, MATH_1, MATH_2, PROBLEMS, QUIZ_Q } from './glyphs.js';

export const ICON_IDS = [
  'subject-english',
  'subject-math',
  'subject-world',
  'english-learn',
  'english-pexeso',
  'english-quiz',
  'english-truefalse',
  'english-chain',
  'english-speech',
  'math-learn',
  'math-pyramids',
  'math-cauldron',
  'math-train',
  'math-problems',
  'math-addition',
  'math-subtraction',
  'math-mixed',
  'world-clock',
  'clock-digital',
  'clock-analog',
] as const;
export type IconId = (typeof ICON_IDS)[number];

export interface IconDef {
  /** Whose disc colour it has. */
  subject: SubjectId;
  /** The drawing inside the disc; `uid` makes its own ids (clip paths) unique on the page. */
  body: (uid: string) => string;
  /** Big saturated fills (True/False): a stronger veil in the dark themes. */
  loud?: boolean;
  /**
   * A simpler drawing for SMALL_ICON px and below (the header's section icon),
   * where the full one's details run together.
   */
  small?: (uid: string) => string;
}

/** The size at and below which an icon draws its `small` body, when it has one. */
export const SMALL_ICON = 24;

/**
 * The drawings' dark inks and the token that lightens each in the dark themes
 * (global.css): on a dark disc they would vanish. `themed()` puts them in.
 */
export const ICON_INKS: Record<string, string> = {
  '#1e293b': '--icon-ink-ink',
  '#334155': '--icon-ink-slate',
  '#475569': '--icon-ink-steel',
  '#2563eb': '--icon-ink-blue',
  '#92400e': '--icon-ink-brown',
  '#9a3412': '--icon-ink-rust',
};

/** A drawing with its dark inks as tokens (`style`, since an attribute cannot hold var()). */
export function themed(svg: string): string {
  return svg.replace(/(fill|stroke)="(#[0-9a-f]{6})"/g, (attr, prop: string, hex: string) => {
    const token = ICON_INKS[hex];
    return token ? `style="${prop}:var(${token}, ${hex})"` : attr;
  });
}

/** The disc colour of each subject in the light themes (the dark ones set `--icon-bg-<subject>`). */
export const ICON_BG: Record<SubjectId, string> = {
  english: '#bfdbfe',
  math: '#fed7aa',
  world: '#bbf7d0',
};

const f2 = (n: number) => Number(n.toFixed(2));

/** A star path (n points, outer radius R, inner r). */
function star(cx: number, cy: number, R: number, r: number, n = 5, rot = -90): string {
  let d = '';
  for (let i = 0; i < n * 2; i++) {
    const a = ((rot + (i * 180) / n) * Math.PI) / 180;
    const rr = i % 2 ? r : R;
    d += `${i ? 'L' : 'M'}${f2(cx + rr * Math.cos(a))} ${f2(cy + rr * Math.sin(a))}`;
  }
  return `${d}Z`;
}

/** A four-pointed sparkle. */
export function sparkle(cx: number, cy: number, R: number, fill: string): string {
  const k = R * 0.18;
  return `<path d="M${cx} ${cy - R}Q${cx + k} ${cy - k} ${cx + R} ${cy}Q${cx + k} ${cy + k} ${cx} ${cy + R}Q${cx - k} ${cy + k} ${cx - R} ${cy}Q${cx - k} ${cy - k} ${cx} ${cy - R}Z" fill="${fill}"/>`;
}

/** The end of a clock hand at `deg` (0 = 12 o'clock) and length `len`. */
function hand(cx: number, cy: number, deg: number, len: number): string {
  const a = ((deg - 90) * Math.PI) / 180;
  return `${f2(cx + len * Math.cos(a))} ${f2(cy + len * Math.sin(a))}`;
}

/** Seven-segment digits, as on the digital clock. */
const SEGMENTS: Record<string, string> = {
  0: 'abcdef',
  1: 'bc',
  2: 'abdeg',
  3: 'abcdg',
  4: 'bcfg',
  5: 'acdfg',
  6: 'acdefg',
  7: 'abc',
  8: 'abcdefg',
  9: 'abcdfg',
};

function segDigit(x: number, y: number, w: number, h: number, t: number, digit: string): string {
  const s: Record<string, number[]> = {
    a: [x + t * 0.55, y, w - t * 1.1, t],
    d: [x + t * 0.55, y + h - t, w - t * 1.1, t],
    g: [x + t * 0.55, y + h / 2 - t / 2, w - t * 1.1, t],
    f: [x, y + t * 0.55, t, h / 2 - t * 0.8],
    b: [x + w - t, y + t * 0.55, t, h / 2 - t * 0.8],
    e: [x, y + h / 2 + t * 0.25, t, h / 2 - t * 0.8],
    c: [x + w - t, y + h / 2 + t * 0.25, t, h / 2 - t * 0.8],
  };
  let out = '';
  for (const [k, [a, b, c, e]] of Object.entries(s)) {
    const fill = SEGMENTS[digit].includes(k)
      ? 'fill="#4ade80"'
      : 'fill="#4ade80" fill-opacity=".12"';
    out += `<rect x="${f2(a)}" y="${f2(b)}" width="${f2(c)}" height="${f2(e)}" rx="${f2(t / 2)}" ${fill}/>`;
  }
  return out;
}

function segTime(cx: number, cy: number, text: string): string {
  const [w, h, t, gap] = [7.6, 14, 2.1, 2.2];
  const colon = t * 1.2;
  let total = -gap;
  for (const ch of text) total += (ch === ':' ? colon : w) + gap;
  let x = cx - total / 2;
  const y = cy - h / 2;
  let out = '';
  for (const ch of text) {
    if (ch === ':') {
      const c = f2(x + colon / 2);
      out += `<circle cx="${c}" cy="${f2(y + h * 0.3)}" r="${f2(t * 0.55)}" fill="#4ade80"/><circle cx="${c}" cy="${f2(y + h * 0.7)}" r="${f2(t * 0.55)}" fill="#4ade80"/>`;
      x += colon + gap;
    } else {
      out += segDigit(x, y, w, h, t, ch);
      x += w + gap;
    }
  }
  return out;
}

const TICK = (x: number, y: number, k = 1) =>
  `<path d="M${f2(x - 4 * k)} ${y}l${f2(3 * k)} ${f2(3 * k)}l${f2(5.5 * k)} ${f2(-6 * k)}" fill="none" stroke="#fff" stroke-width="${f2(2.6 * k)}" stroke-linecap="round" stroke-linejoin="round"/>`;

const ANALOG_TICKS = Array.from({ length: 12 }, (_, i) => {
  const inner = i % 3 === 0 ? 13.5 : 15.5;
  return `M${hand(32, 32, i * 30, inner)}L${hand(32, 32, i * 30, 18)}`;
}).join('');

const fixed = (svg: string) => () => svg;

export const ICONS: Record<IconId, IconDef> = {
  'subject-english': {
    subject: 'english',
    body: fixed(
      `<rect x="9" y="12" width="46" height="30" rx="11" fill="#fff"/><path d="M18 39L14 52L29 41Z" fill="#fff"/><path d="${EN_A}" fill="#ef4444"/><path d="${EN_B}" fill="#2563eb"/><path d="${EN_C}" fill="#16a34a"/>`,
    ),
  },
  'subject-math': {
    subject: 'math',
    body: fixed(
      `<rect x="10" y="10" width="20" height="20" rx="6" fill="#fff"/><path d="${MATH_1}" fill="#c2410c"/><rect x="34" y="10" width="20" height="20" rx="6" fill="#fb923c"/><path d="M44 14.5v11M38.5 20h11" stroke="#fff" stroke-width="3.6" stroke-linecap="round"/><rect x="10" y="34" width="20" height="20" rx="6" fill="#60a5fa"/><path d="M14.5 44h11" stroke="#fff" stroke-width="3.6" stroke-linecap="round"/><rect x="34" y="34" width="20" height="20" rx="6" fill="#fff"/><path d="${MATH_2}" fill="#c2410c"/>`,
    ),
  },
  'subject-world': {
    subject: 'world',
    body: fixed(
      `<circle cx="50" cy="15" r="5.5" fill="#fbbf24"/><path d="M-2 50Q32 38 66 50V66H-2Z" fill="#86efac"/><rect x="29" y="31" width="6" height="17" rx="2" fill="#a16207"/><circle cx="32" cy="24" r="12" fill="#22c55e"/><circle cx="23.5" cy="30" r="7.5" fill="#16a34a"/><circle cx="40.5" cy="30" r="7.5" fill="#16a34a"/><circle cx="28" cy="19" r="3.5" fill="#4ade80"/><circle cx="27" cy="27" r="2.2" fill="#ef4444"/><circle cx="38" cy="23" r="2.2" fill="#ef4444"/><circle cx="34" cy="32" r="2" fill="#ef4444"/>`,
    ),
  },
  'english-learn': {
    subject: 'english',
    body: fixed(
      `<path d="M8 23V48Q20 45 32 49Q44 45 56 48V23Z" fill="#2563eb"/><path d="M11 19Q21 16 31 20V46Q21 42 11 45Z" fill="#fff"/><path d="M33 20Q43 16 53 19V45Q43 42 33 46Z" fill="#fff"/><path d="${LEARN_A}" fill="#ef4444"/><path d="M37 28h12M37 33h12M37 38h8" stroke="#bfdbfe" stroke-width="2.6" stroke-linecap="round"/><path d="M45 17.5V29l3-2.6 3 2.6V16.8" fill="#f43f5e"/>`,
    ),
  },
  'english-pexeso': {
    subject: 'english',
    body: fixed(
      `<g transform="rotate(-12 22 32)"><rect x="9" y="16" width="25" height="33" rx="5" fill="#818cf8"/><rect x="12.5" y="19.5" width="18" height="26" rx="3" fill="none" stroke="#c7d2fe" stroke-width="1.6"/><path d="${star(21.5, 32.5, 6, 2.6)}" fill="#fff"/></g><g transform="rotate(10 42 32)"><rect x="30" y="16" width="25" height="33" rx="5" fill="#fff"/><circle cx="42.5" cy="35" r="7" fill="#ef4444"/><path d="M42.5 29v-4" stroke="#92400e" stroke-width="1.8" stroke-linecap="round"/><path d="M43 28q3-5 8-3q-3 5-8 3z" fill="#22c55e"/></g>`,
    ),
  },
  'english-quiz': {
    subject: 'english',
    body: fixed(
      `<rect x="15" y="7" width="34" height="22" rx="9" fill="#fff"/><path d="M28.5 28L32 34L35.5 28Z" fill="#fff"/><path d="${QUIZ_Q}" fill="#8b5cf6"/><rect x="15.5" y="36" width="15.5" height="9" rx="3.5" fill="#fff"/><rect x="33" y="36" width="15.5" height="9" rx="3.5" fill="#22c55e"/>${TICK(40.6, 40.3, 0.85)}<rect x="15.5" y="47" width="15.5" height="9" rx="3.5" fill="#fff"/><rect x="33" y="47" width="15.5" height="9" rx="3.5" fill="#fff"/><path d="M19.5 40.5h7.5M19.5 51.5h7.5M37 51.5h7.5" stroke="#93c5fd" stroke-width="2.4" stroke-linecap="round"/>`,
    ),
  },
  'english-truefalse': {
    subject: 'english',
    loud: true,
    body: fixed(
      `<rect width="32" height="64" fill="#4ade80"/><rect x="32" width="32" height="64" fill="#f87171"/><path d="M10 33l6 6l10-12" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M38.5 27l11 11M49.5 27l-11 11" stroke="#fff" stroke-width="5" stroke-linecap="round"/>`,
    ),
  },
  'english-chain': {
    subject: 'english',
    // The blue link passes over the orange one at the bottom crossing (drawn again, clipped).
    body: (uid) =>
      `<clipPath id="${uid}-link"><rect x="24" y="32" width="16" height="12"/></clipPath><g transform="rotate(-30 32 32)"><rect x="8" y="24" width="29" height="16" rx="8" fill="none" stroke="#2563eb" stroke-width="5.5"/><rect x="27" y="24" width="29" height="16" rx="8" fill="none" stroke="#f59e0b" stroke-width="5.5"/><rect x="8" y="24" width="29" height="16" rx="8" fill="none" stroke="#2563eb" stroke-width="5.5" clip-path="url(#${uid}-link)"/></g>`,
  },
  'english-speech': {
    subject: 'english',
    body: fixed(
      `<path d="M12 21q-4 7 0 14M52 21q4 7 0 14" fill="none" stroke="#2563eb" stroke-width="3" stroke-linecap="round"/><path d="M17 24q-2 4 0 8M47 24q2 4 0 8" fill="none" stroke="#60a5fa" stroke-width="2.6" stroke-linecap="round"/><path d="M20 28a12 12 0 0 0 24 0" fill="none" stroke="#475569" stroke-width="3.5" stroke-linecap="round"/><path d="M32 40V48M25 49.5H39" stroke="#475569" stroke-width="3.5" stroke-linecap="round"/><rect x="24.5" y="10" width="15" height="25" rx="7.5" fill="#8b5cf6"/><path d="M28.5 17h7M28.5 22h7M28.5 27h7" stroke="#c4b5fd" stroke-width="2" stroke-linecap="round"/>`,
    ),
  },
  'math-learn': {
    subject: 'math',
    body: fixed(
      `<rect x="6" y="17" width="52" height="30" rx="9" fill="#fff"/><circle cx="13" cy="27.5" r="4.2" fill="#ef4444"/><circle cx="22" cy="27.5" r="4.2" fill="#ef4444"/><circle cx="17.5" cy="36.5" r="4.2" fill="#ef4444"/><path d="M33 27.5v9M28.5 32h9" stroke="#ea580c" stroke-width="3.2" stroke-linecap="round"/><circle cx="43" cy="32" r="4.2" fill="#3b82f6"/><circle cx="52" cy="32" r="4.2" fill="#3b82f6"/>`,
    ),
    // Two big dots and a plus: readable at 18px.
    small: fixed(
      `<rect x="5" y="16" width="54" height="32" rx="10" fill="#fff"/><circle cx="17" cy="32" r="8" fill="#ef4444"/><path d="M32 25v14M25 32h14" stroke="#ea580c" stroke-width="5" stroke-linecap="round"/><circle cx="47" cy="32" r="8" fill="#3b82f6"/>`,
    ),
  },
  'math-pyramids': {
    subject: 'math',
    body: fixed(
      `<rect x="7" y="41" width="15.5" height="13" rx="3.5" fill="#f97316"/><rect x="24.25" y="41" width="15.5" height="13" rx="3.5" fill="#f97316"/><rect x="41.5" y="41" width="15.5" height="13" rx="3.5" fill="#f97316"/><rect x="15.6" y="26.5" width="15.5" height="13" rx="3.5" fill="#fb923c"/><rect x="32.9" y="26.5" width="15.5" height="13" rx="3.5" fill="#fb923c"/><rect x="24.25" y="12" width="15.5" height="13" rx="3.5" fill="#fff"/><path d="M10 44.5h5M27.2 44.5h5M44.5 44.5h5M18.6 30h5M35.9 30h5" stroke="#fff" stroke-opacity=".55" stroke-width="2" stroke-linecap="round"/>`,
    ),
  },
  'math-cauldron': {
    subject: 'math',
    body: fixed(
      `<path d="M19 58Q21 47 26 52Q28 42 32 50Q36 42 38 52Q43 47 45 58Z" fill="#f97316"/><path d="M25 58Q28 50 32 54Q36 50 39 58Z" fill="#fbbf24"/><ellipse cx="32" cy="38" rx="18" ry="13.5" fill="#334155"/><path d="M20 37q1.5 6.5 7 9" fill="none" stroke="#64748b" stroke-width="2.4" stroke-linecap="round"/><ellipse cx="32" cy="27" rx="19.5" ry="5.5" fill="#475569"/><ellipse cx="32" cy="26.6" rx="15.5" ry="3.4" fill="#4ade80"/><circle cx="26" cy="19" r="3.2" fill="#86efac"/><circle cx="34.5" cy="14" r="2.3" fill="#86efac"/><circle cx="38.5" cy="21" r="1.8" fill="#86efac"/>${sparkle(47, 13, 5, '#a855f7')}`,
    ),
  },
  'math-train': {
    subject: 'math',
    body: fixed(
      `<path d="M4 51H60" stroke="#9a3412" stroke-width="2.4" stroke-linecap="round"/><circle cx="17" cy="9" r="3" fill="#fff"/><circle cx="23.5" cy="6.5" r="4" fill="#fff"/><circle cx="11.5" cy="14" r="2.4" fill="#fff"/><rect x="14" y="16" width="8" height="12" rx="1.5" fill="#334155"/><rect x="12" y="14.5" width="12" height="3.5" rx="1.5" fill="#334155"/><rect x="9" y="26" width="28" height="16" rx="6" fill="#ef4444"/><rect x="34" y="18" width="18" height="24" rx="3" fill="#ef4444"/><rect x="32" y="15" width="22" height="5" rx="2" fill="#b91c1c"/><rect x="38" y="22.5" width="10" height="8" rx="2" fill="#bfdbfe"/><path d="M9 34H37" stroke="#fbbf24" stroke-width="2.4"/><circle cx="18" cy="44" r="5.5" fill="#334155"/><circle cx="43" cy="44" r="5.5" fill="#334155"/><circle cx="18" cy="44" r="2" fill="#cbd5e1"/><circle cx="43" cy="44" r="2" fill="#cbd5e1"/>`,
    ),
  },
  'math-problems': {
    subject: 'math',
    body: fixed(
      `<path d="M18 49L14.5 58M46 49L49.5 58" stroke="#92400e" stroke-width="3" stroke-linecap="round"/><rect x="7" y="12" width="50" height="36" rx="5" fill="#b45309"/><rect x="10.5" y="15.5" width="43" height="29" rx="2.5" fill="#334155"/><path d="${PROBLEMS}" fill="#fff"/><rect x="40" y="41" width="9" height="2.8" rx="1.2" fill="#fff"/>`,
    ),
  },
  'math-addition': {
    subject: 'math',
    body: fixed(
      `<rect x="14" y="14" width="36" height="36" rx="11" fill="#fb923c"/><path d="M32 22.5v19M22.5 32h19" stroke="#fff" stroke-width="6" stroke-linecap="round"/>`,
    ),
  },
  'math-subtraction': {
    subject: 'math',
    body: fixed(
      `<rect x="14" y="14" width="36" height="36" rx="11" fill="#60a5fa"/><path d="M22.5 32h19" stroke="#fff" stroke-width="6" stroke-linecap="round"/>`,
    ),
  },
  'math-mixed': {
    subject: 'math',
    body: fixed(
      `<rect x="10" y="10" width="24" height="24" rx="7.5" fill="#fb923c"/><path d="M22 15.5v13M15.5 22h13" stroke="#fff" stroke-width="4.4" stroke-linecap="round"/><rect x="30" y="30" width="24" height="24" rx="7.5" fill="#60a5fa"/><path d="M35.5 42h13" stroke="#fff" stroke-width="4.4" stroke-linecap="round"/>`,
    ),
  },
  'world-clock': {
    subject: 'world',
    body: fixed(
      `<path d="M21 49L16 56M43 49L48 56" stroke="#b91c1c" stroke-width="3.5" stroke-linecap="round"/><circle cx="18" cy="17" r="7.5" fill="#fbbf24"/><circle cx="46" cy="17" r="7.5" fill="#fbbf24"/><circle cx="32" cy="34" r="19" fill="#ef4444"/><circle cx="32" cy="34" r="14.5" fill="#fff"/><path d="M32 22.5v2.5M43.5 34H41M32 45.5V43M20.5 34H23" stroke="#94a3b8" stroke-width="2" stroke-linecap="round"/><path d="M32 34L${hand(32, 34, -60, 8)}M32 34L${hand(32, 34, 60, 11)}" stroke="#334155" stroke-width="2.8" stroke-linecap="round"/><circle cx="32" cy="34" r="2" fill="#ef4444"/>`,
    ),
  },
  'clock-digital': {
    subject: 'world',
    body: fixed(
      `<path d="M16 45.5v4M48 45.5v4" stroke="#334155" stroke-width="3.2" stroke-linecap="round"/><rect x="5" y="18" width="54" height="28" rx="7" fill="#1e293b"/><rect x="8" y="21" width="48" height="22" rx="4" fill="#0f172a"/>${segTime(32, 32, '13:30')}`,
    ),
  },
  'clock-analog': {
    subject: 'world',
    body: fixed(
      `<circle cx="32" cy="32" r="22" fill="#fff" stroke="#16a34a" stroke-width="4"/><path d="${ANALOG_TICKS}" stroke="#94a3b8" stroke-width="2" stroke-linecap="round"/><path d="M32 32L${hand(32, 32, 90, 9.5)}" stroke="#334155" stroke-width="3.6" stroke-linecap="round"/><path d="M32 32L${hand(32, 32, 0, 14)}" stroke="#334155" stroke-width="2.4" stroke-linecap="round"/><circle cx="32" cy="32" r="2.4" fill="#16a34a"/>`,
    ),
  },
};

export const isIconId = (id: string): id is IconId => (ICON_IDS as readonly string[]).includes(id);
