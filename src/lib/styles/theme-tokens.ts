/**
 * Reads the themes' colours from global.css for the contrast tests
 * (glass.test.ts, motif.test.ts), so a test never keeps its own copy of a token.
 * Test helper only: the app never imports it.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export const css = readFileSync(join(import.meta.dirname, 'global.css'), 'utf8');

export type Theme = 'morning' | 'afternoon' | 'evening' | 'night';
export const THEMES: Theme[] = ['morning', 'afternoon', 'evening', 'night'];
export const isDark = (theme: Theme) => theme === 'evening' || theme === 'night';
export type Rgb = [number, number, number];

/** A rule's declarations; the rule starts a line (`body.night` is not the end of `body.evening,\nbody.night`). */
export function block(selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const at = css.search(new RegExp(`(?<!,\\n)^${escaped} \\{`, 'm'));
  if (at < 0) throw new Error(`no rule ${selector}`);
  return css.slice(at, css.indexOf('\n}', at));
}

export const declared = (rule: string, name: string) =>
  rule.match(new RegExp(`\\s${name}: ([^;]+);`))?.[1];

/** A token as a theme sees it: its own rule, then the shared dark rule, then :root. */
export function themeToken(theme: Theme, name: string): string {
  const rules = [block(`body.${theme}`)];
  if (isDark(theme)) rules.push(block('body.evening,\nbody.night'));
  rules.push(block(':root'));
  for (const rule of rules) {
    const value = declared(rule, name);
    if (value) return value;
  }
  throw new Error(`${name} not set for ${theme}`);
}

/** A subject token as a theme sees it (dark themes share one rule per subject). */
export function subjectToken(theme: Theme, subject: string, name: string): string {
  const rule = isDark(theme)
    ? block(`body.evening [data-subject='${subject}'],\nbody.night [data-subject='${subject}']`)
    : block(`[data-subject='${subject}']`);
  return declared(rule, name) ?? themeToken(theme, name);
}

export const hex = (h: string): Rgb => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb;
export const rgba = (v: string): [Rgb, number] => {
  const [r, g, b, a = 1] = v.match(/[\d.]+/g)!.map(Number);
  return [[r, g, b], a];
};
export const colour = (v: string): [Rgb, number] => (v.startsWith('#') ? [hex(v), 1] : rgba(v));

const channel = (c: number) => {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
const lum = ([r, g, b]: Rgb) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
export const contrast = (a: Rgb, b: Rgb) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
export const over = (top: Rgb, alpha: number, bottom: Rgb): Rgb =>
  bottom.map((c, i) => c * (1 - alpha) + top[i] * alpha) as Rgb;

/**
 * Every sky colour of a theme: each gradient stop, bare and (unless `waves` is
 * false) under all four waves. `motif` lays a subject's motif ([colour, alpha])
 * on the sky first: it is drawn under the waves (SubjectShell).
 */
export function skies(
  theme: Theme,
  { waves: withWaves = true, motif }: { waves?: boolean; motif?: [Rgb, number] } = {},
): Rgb[] {
  const rule = block(`body.${theme}`);
  const stops = (rule.match(/background: linear-gradient\(([^;]*)\);/)?.[1] ?? '').match(
    /#[0-9a-f]{6}/g,
  )!;
  const waves = [1, 2, 3, 4].map((n) => rgba(declared(rule, `--wave-${n}`)!));
  return stops.flatMap((stop) => {
    const bare = motif ? over(motif[0], motif[1], hex(stop)) : hex(stop);
    return withWaves ? [bare, waves.reduce((c, [w, a]) => over(w, a, c), bare)] : [bare];
  });
}
