import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SUBJECTS } from '#lib/curriculum/games.js';
import {
  block,
  colour,
  declared,
  contrast,
  css,
  over,
  type Rgb,
  skies,
  subjectToken,
  THEMES,
  themeToken,
} from './theme-tokens.js';

/**
 * Text on a glass card over the worst that can be behind it: every sky stop, bare
 * and under the waves, and the top sheen where a card's first line sits (half of
 * it: the sheen fades out at 45% of the card's height, text starts at about a
 * fifth). Menus have the subject's motif under the glass: thin strokes the blur
 * spreads out, so half its colour at most. Games have the plain sky.
 */
const SHEEN_AT_TEXT = 0.5;
const MOTIF_UNDER_BLUR = 0.5;

type Theme = (typeof THEMES)[number];
const DARK = new Set<Theme>(['evening', 'night']);

function glassColours(theme: Theme, subject: string | null) {
  const [tint, tintAlpha] = colour(themeToken(theme, '--glass-tint'));
  const [sheen, sheenAlpha] = colour(themeToken(theme, '--glass-sheen'));
  // The motif lies on the sky under the waves (SubjectShell draws it first).
  const motif: [Rgb, number] | undefined = subject
    ? [
        colour(subjectToken(theme, subject, '--subject-motif'))[0],
        Number(themeToken(theme, '--motif-opacity')) * MOTIF_UNDER_BLUR,
      ]
    : undefined;
  return skies(theme, { motif }).flatMap((under) => {
    const glass = over(tint, tintAlpha, under);
    return [glass, over(sheen, sheenAlpha * SHEEN_AT_TEXT, glass)];
  });
}

/** A translucent token laid over each background. */
const layered = (value: string, backgrounds: ReturnType<typeof glassColours>) => {
  const [c, a] = colour(value);
  return backgrounds.map((b) => over(c, a, b));
};
/** --correct-bg and --wrong-bg alias the -bg tokens on body. */
const CHIPS = { '--correct-bg': '--success-bg', '--wrong-bg': '--danger-bg' } as const;

function expectContrast(
  theme: Theme,
  backgrounds: ReturnType<typeof glassColours>,
  checks: [string, string, number][],
) {
  for (const bg of backgrounds)
    for (const [name, value, min] of checks)
      expect(contrast(colour(value)[0], bg), `${theme} ${name} ${value}`).toBeGreaterThanOrEqual(
        min,
      );
}

describe('glass cards', () => {
  for (const theme of THEMES)
    for (const { id } of SUBJECTS) {
      const ink = subjectToken(theme, id, '--subject-ink');
      it(`${theme}, ${id} menu: text stays readable over the motif`, () => {
        expectContrast(theme, glassColours(theme, id), [
          ['--text', themeToken(theme, '--text'), 4.5],
          ['--text-light', themeToken(theme, '--text-light'), 4.5],
          ['--subject-ink', ink, 4.5],
        ]);
      });

      it(`${theme}, ${id} game: text, inks and chips on the plain sky`, () => {
        const glass = glassColours(theme, null);
        expectContrast(theme, glass, [
          ['--text', themeToken(theme, '--text'), 4.5],
          ['--text-light', themeToken(theme, '--text-light'), 4.5],
          ['--subject-ink', ink, 4.5],
          // Feedback lines ("Správně!", "Špatně!") on the card.
          ['--success', themeToken(theme, '--success'), 4.5],
          ['--danger', themeToken(theme, '--danger'), 4.5],
          // Large bold text only (the asked word): 3:1.
          ['--word-primary', themeToken(theme, '--word-primary'), 3],
        ]);
        // On its tint (a given pyramid cell, the done screen's score chip): accent
        // text is large and bold there (3:1), the chip's label is body text.
        expectContrast(theme, layered(subjectToken(theme, id, '--subject-tint'), glass), [
          ['--subject-ink on --subject-tint', ink, 3],
          ['--text on --subject-tint', themeToken(theme, '--text'), 4.5],
        ]);
      });
    }

  /*
   * A tint has about the lightness of the light skies (1.0 to 1.2:1): a given
   * pyramid cell vanished (owner). Its ring in the subject's ink, one rule for
   * every theme, is the tile's edge: 3:1 on every sky stop, bare and under the waves.
   */
  for (const { id } of SUBJECTS) {
    it(`${id}: tinted tiles have the ink ring in every theme`, () => {
      expect(declared(block(`[data-subject='${id}']`), '--subject-ring')).toBe(
        'inset 0 0 0 2px var(--subject-ink)',
      );
      const dark = block(`body.evening [data-subject='${id}'],\nbody.night [data-subject='${id}']`);
      expect(declared(dark, '--subject-ring')).toBeUndefined();
    });
    for (const theme of THEMES)
      it(`${theme}, ${id}: the ring of a tinted tile shows on the sky`, () => {
        const ink = colour(subjectToken(theme, id, '--subject-ink'))[0];
        for (const sky of skies(theme))
          expect(contrast(ink, sky), `${theme} ${id}`).toBeGreaterThanOrEqual(3);
      });
  }

  for (const theme of THEMES) {
    const glass = glassColours(theme, null);
    it(`${theme}: right and wrong text on its chip, frames 3:1`, () => {
      expectContrast(theme, layered(themeToken(theme, CHIPS['--correct-bg']), glass), [
        ['--success on --correct-bg', themeToken(theme, '--success'), 4.5],
      ]);
      expectContrast(theme, layered(themeToken(theme, CHIPS['--wrong-bg']), glass), [
        ['--danger on --wrong-bg', themeToken(theme, '--danger'), 4.5],
      ]);
      // The info chip (Feedback): calm text, and the right answer named after a
      // wrong one in the success colour; on a card's glass or on the bare sky.
      expectContrast(
        theme,
        layered(themeToken(theme, '--card-solid'), [...glass, ...skies(theme)]),
        [
          ['--text on --card-solid', themeToken(theme, '--text'), 4.5],
          ['--success on --card-solid', themeToken(theme, '--success'), 4.5],
        ],
      );
      // A frame borders glass or, round a button, the bare sky.
      expectContrast(
        theme,
        [...glass, ...skies(theme)],
        [
          ['--success-frame', themeToken(theme, '--success-frame'), 3],
          ['--danger-frame', themeToken(theme, '--danger-frame'), 3],
        ],
      );
      // A wrong tag or button filled with the frame colour, its text in --card-solid.
      const label = colour(themeToken(theme, '--card-solid'))[0];
      const fill = colour(themeToken(theme, '--danger-frame'))[0];
      expect(contrast(label, fill), theme).toBeGreaterThanOrEqual(4.5);
    });
  }

  it('dark themes: a card being read has a ring, and hover is neutral, not its violet', () => {
    for (const theme of THEMES.filter((t) => DARK.has(t))) {
      expect(themeToken(theme, '--speaking-ring')).toMatch(/^0 0 0 [1-9]px #/);
      const [r, g, b] = colour(themeToken(theme, '--hover-border'))[0];
      // Neutral: the channels within 30 of each other (a grey, not a tint of violet).
      expect(Math.max(r, g, b) - Math.min(r, g, b), theme).toBeLessThanOrEqual(30);
      expect(themeToken(theme, '--hover-border')).toBe(themeToken(theme, '--border-strong'));
    }
  });

  it('falls back to the opaque card without a blur or with reduced transparency', () => {
    for (const query of [
      '@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px)))',
      '@media (prefers-reduced-transparency: reduce)',
    ]) {
      const at = css.indexOf(query);
      expect(at, query).toBeGreaterThanOrEqual(0);
      const rule = css.slice(at, css.indexOf('\n}', at));
      expect(rule).toContain('--glass-fill: var(--card);');
      expect(rule).toContain('--glass-blur: none;');
    }
  });

  /*
   * The build's CSS minifier keeps only the prefixed line when both are written
   * (Chrome then blurs nothing); it adds the prefix itself.
   */
  it('writes backdrop-filter without the -webkit- copy', () => {
    const root = join(import.meta.dirname, '..', '..');
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) walk(path);
        else if (/\.(svelte|css)$/.test(name)) files.push(path);
      }
    };
    walk(root);
    for (const file of files) {
      const lines = readFileSync(file, 'utf8')
        .split('\n')
        .filter((l) => /^\s*-webkit-backdrop-filter:/.test(l));
      expect(lines, file).toEqual([]);
    }
  });
});
