import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SUBJECTS } from '#lib/curriculum/games.js';
import {
  DRAWN_DENSITY,
  DRAWN_GAP,
  DRAWN_TILE,
  drawnMotif,
  driftSeconds,
  MOTIF_SPEED,
  MOTIF_TILE,
  MOTIFS,
  subjectMotif,
} from './motif.js';
import {
  block,
  declared,
  rgba,
  css,
  colour,
  contrast,
  over,
  skies,
  subjectToken,
  THEMES,
  themeToken,
} from './styles/theme-tokens.js';

const token = (rule: string, name: string) => rule.match(new RegExp(`${name}: ([^;]+);`))?.[1];

describe('subject motifs', () => {
  it('every subject has its pattern: drawn paths, English written from the words', () => {
    expect(Object.keys(MOTIFS).sort()).toEqual(
      SUBJECTS.map((s) => s.id)
        .filter((id) => id !== 'english')
        .sort(),
    );
    for (const [subject, motif] of Object.entries(MOTIFS)) {
      expect(motif().svg.length, subject).toBeGreaterThan(100);
      expect(motif().svg, subject).not.toMatch(/<text|font-family/);
    }
    const english = subjectMotif('english', ['cat', 'dog'], '1');
    expect(english.svg).toMatch(/<text[^>]*>cat<\/text>/);
    // The shell while a subject loads: no words yet, an empty tile.
    expect(subjectMotif('english', [], '1').svg).toBe('');
  });

  for (const subject of ['math', 'world'] as const)
    it(`${subject}: a large seeded tile at the old density, no shape touching another`, () => {
      const motif = drawnMotif(subject);
      // Not 400 (three identical repeats across 1280 px), nor a divisor of 1280.
      expect(motif.tile).toBe(DRAWN_TILE);
      expect(1280 % motif.tile).not.toBe(0);
      expect(drawnMotif(subject)).toEqual(motif);
      const groups = motif.svg.match(/<g transform="translate\(([-\d.]+) ([-\d.]+)\)/g)!;
      const centres = groups.map((g) => g.match(/[-\d.]+/g)!.map(Number));
      const inside = centres.filter(
        ([x, y]) => x >= 0 && x < DRAWN_TILE && y >= 0 && y < DRAWN_TILE,
      );
      // Every shape placed: the density of the old 400 px tile.
      expect(inside.length).toBe(DRAWN_DENSITY[subject] * (DRAWN_TILE / MOTIF_TILE) ** 2);
      // Copies across the edges only add shapes outside the tile.
      expect(groups.length).toBeGreaterThanOrEqual(inside.length);
      // Spread out: no two centres closer than the gap.
      for (let i = 0; i < inside.length; i++)
        for (let j = i + 1; j < inside.length; j++) {
          const [a, b] = [inside[i], inside[j]];
          expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeGreaterThan(DRAWN_GAP);
        }
    });

  it('drifts by exactly one tile, slowly and smoothly, the same speed at every tile size', () => {
    const shell = readFileSync(
      join(import.meta.dirname, 'components', 'SubjectShell.svelte'),
      'utf8',
    );
    expect(shell).toContain('translate(var(--motif-tile), var(--motif-tile))');
    expect(shell).toContain('top: calc(-1 * var(--motif-tile));');
    expect(shell).toContain('left: calc(-1 * var(--motif-tile));');
    // Linear: steps read as jumps.
    expect(shell).toContain('animation: motifDrift var(--motif-drift) linear infinite;');
    expect(shell).toContain('style:--motif-drift="{driftSeconds(drawn.tile)}s"');
    expect(MOTIF_SPEED).toBeLessThanOrEqual(5);
    expect(driftSeconds(MOTIF_TILE)).toBe(90);
    for (const tile of [400, 1000, 1200]) {
      expect(Math.abs(tile / driftSeconds(tile) - MOTIF_SPEED)).toBeLessThan(0.05);
    }
  });

  it('every subject has its tokens in the light and the dark themes', () => {
    for (const { id } of SUBJECTS) {
      const light = block(`[data-subject='${id}']`);
      for (const name of ['--subject-accent', '--subject-ink', '--subject-tint', '--subject-motif'])
        expect(token(light, name), `${id} ${name}`).toMatch(/^#[0-9a-f]{6}$/);
      // The icon disc: the dark themes' --icon-bg-<id>, else the light colour.
      expect(token(light, '--subject-icon-bg'), id).toMatch(
        new RegExp(`^var\\(--icon-bg-${id}, #[0-9a-f]{6}\\)$`),
      );
      expect(token(block('body.evening,\nbody.night'), `--icon-bg-${id}`), id).toMatch(
        /^#[0-9a-f]{6}$/,
      );
      const dark = block(`body.evening [data-subject='${id}'],\nbody.night [data-subject='${id}']`);
      for (const name of ['--subject-ink', '--subject-tint', '--subject-motif'])
        expect(token(dark, name), `${id} dark ${name}`).toBeDefined();
      expect(css, id).toContain(`body.evening [data-subject='${id}'],`);
    }
  });

  it('keeps text readable over the pattern in every theme', () => {
    expect(Number(token(block(':root'), '--motif-opacity'))).toBeLessThanOrEqual(0.1);
    for (const theme of THEMES) {
      const alpha = Number(themeToken(theme, '--motif-opacity'));
      expect(alpha, theme).toBeGreaterThan(0);
      expect(alpha, theme).toBeLessThanOrEqual(0.1);
      const text = colour(themeToken(theme, '--text'))[0];
      const muted = colour(themeToken(theme, '--text-light'))[0];
      // Muted text is quieter than body text: not the same colour under another name.
      expect(contrast(text, muted), theme).toBeGreaterThanOrEqual(1.15);
      for (const { id } of SUBJECTS) {
        const motif = colour(subjectToken(theme, id, '--subject-motif'))[0];
        // The open sky's stops; the waves at the foot of the page sit behind cards (glass.test.ts).
        for (const bare of skies(theme, { waves: false })) {
          const sky = over(motif, alpha, bare);
          const where = `${theme} ${id} ${bare.join(',')}`;
          // Body and muted text straight on the sky (cards: glass.test.ts).
          expect(contrast(text, sky), where).toBeGreaterThanOrEqual(4.5);
          expect(contrast(muted, sky), where).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });

  // Accent text straight on the sky (a subject's title word, large and bold): 4:1
  // over the motif in every theme.
  it('accent ink on the open sky over the motif: 4:1 as large bold text', () => {
    for (const theme of THEMES)
      for (const { id } of SUBJECTS) {
        const ink = colour(subjectToken(theme, id, '--subject-ink'))[0];
        const motif = colour(subjectToken(theme, id, '--subject-motif'))[0];
        const alpha = Number(themeToken(theme, '--motif-opacity'));
        for (const sky of skies(theme, { waves: false, motif: [motif, alpha] }))
          expect(contrast(ink, sky), `${theme} ${id}`).toBeGreaterThanOrEqual(4);
      }
  });

  // The foot of the sky, motif and waves over it: only body text sits there (the
  // clock's labels); muted and accent text stay on cards or above the waves.
  it('body text over the motif and the waves: 4.5:1', () => {
    for (const theme of THEMES) {
      const text = colour(themeToken(theme, '--text'))[0];
      for (const { id } of SUBJECTS) {
        const motif = colour(subjectToken(theme, id, '--subject-motif'))[0];
        const alpha = Number(themeToken(theme, '--motif-opacity'));
        for (const sky of skies(theme, { motif: [motif, alpha] }))
          expect(contrast(text, sky), `${theme} ${id}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('fades out under the waves: translucent layers, each covering more, no blur', () => {
    const waves = readFileSync(join(import.meta.dirname, 'components', 'Waves.svelte'), 'utf8');
    expect(waves).not.toMatch(/opacity:|filter:/);
    for (const theme of THEMES) {
      const rule = block(`body.${theme}`);
      const alphas = [1, 2, 3, 4].map((n) => rgba(declared(rule, `--wave-${n}`)!)[1]);
      // Back to front: the back wave covers little, the front one most, none all.
      for (let i = 1; i < 4; i++) expect(alphas[i], theme).toBeGreaterThan(alphas[i - 1]);
      expect(alphas[0], theme).toBeLessThanOrEqual(0.15);
      expect(alphas[3], theme).toBeGreaterThanOrEqual(0.4);
      expect(alphas[3], theme).toBeLessThan(1);
    }
  });
});
