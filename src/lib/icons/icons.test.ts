import { describe, expect, it } from 'vitest';
import {
  ARITHMETIC_KINDS,
  CLOCK_KINDS,
  ENGLISH_GAME_DEFS,
  KIND_ICONS,
  MATH_GAME_DEFS,
  PYRAMID_KINDS,
  SUBJECTS,
  WORLD_GAME_DEFS,
} from '#lib/curriculum/games.js';
import { GRADE_IDS, gradeGames, gradeSubjects, hubGames } from '#lib/curriculum/index.js';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ICON_IDS, ICONS, SMALL_ICON } from './icons.js';

const GAMES = [...ENGLISH_GAME_DEFS, ...MATH_GAME_DEFS, ...WORLD_GAME_DEFS];

describe('icon set', () => {
  it('the header draws section icons small: Math Learn has a simpler drawing there', () => {
    const header = readFileSync(
      join(import.meta.dirname, '..', 'components', 'AppHeader.svelte'),
      'utf8',
    );
    const size = Number(header.match(/<Icon id=\{sectionIcon\} size=\{(\d+)\}/)![1]);
    expect(size).toBeLessThanOrEqual(SMALL_ICON);
    const small = ICONS['math-learn'].small!('u1');
    // Three shapes, not the full card of seven dots.
    expect(small.match(/<circle/g)).toHaveLength(2);
  });

  it('draws every icon id once', () => {
    expect(Object.keys(ICONS).sort()).toEqual([...ICON_IDS].sort());
    expect(new Set(ICON_IDS).size).toBe(ICON_IDS.length);
  });

  it('gives every subject, game and variant of the registry an icon of the set', () => {
    for (const subject of SUBJECTS) {
      expect(ICON_IDS, subject.id).toContain(subject.icon);
      expect(ICONS[subject.icon].subject).toBe(subject.id);
    }
    for (const game of GAMES) {
      expect(ICON_IDS, `${game.subject}/${game.slug}`).toContain(game.icon);
      // The disc colour is the game's subject.
      expect(ICONS[game.icon].subject, game.slug).toBe(game.subject);
    }
    for (const kind of [...ARITHMETIC_KINDS, ...PYRAMID_KINDS, ...CLOCK_KINDS])
      expect(ICON_IDS, kind).toContain(KIND_ICONS[kind]);
  });

  it('has one icon per game: no two games share a picture', () => {
    const icons = GAMES.map((g) => g.icon);
    expect(new Set(icons).size).toBe(icons.length);
  });

  it('draws text as paths and keeps its ids unique per instance', () => {
    for (const id of ICON_IDS) {
      const svg = ICONS[id].body('u1');
      expect(svg, id).not.toMatch(/<text|<use|font-family/);
      for (const [, ref] of svg.matchAll(/id="([^"]+)"/g)) expect(ref, id).toMatch(/^u1-/);
      expect(svg, id).not.toMatch(/NaN|undefined/);
    }
  });
});

describe('grade hub chips', () => {
  it("are exactly the grade's enabled games of each subject, in menu order", () => {
    for (const grade of GRADE_IDS)
      for (const subject of gradeSubjects(grade))
        expect(hubGames(grade, subject.id)).toEqual(
          gradeGames(grade, subject.id).map((g) => ({ icon: g.icon, name: g.name })),
        );
  });
});

describe('icons in the dark themes', () => {
  it('draws every dark ink through its token, so the dark themes can lighten it', async () => {
    const { readFileSync } = await import('node:fs');
    const { join } = await import('node:path');
    const { themed, ICON_INKS } = await import('./icons.js');
    const css = readFileSync(join(import.meta.dirname, '..', 'styles', 'global.css'), 'utf8');
    for (const token of Object.values(ICON_INKS)) expect(css, token).toContain(`${token}: #`);
    for (const id of ICON_IDS) {
      const svg = themed(ICONS[id].body('u1'));
      for (const hex of Object.keys(ICON_INKS))
        expect(svg, `${id} ${hex}`).not.toContain(`="${hex}"`);
    }
  });
});
