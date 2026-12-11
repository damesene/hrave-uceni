/**
 * Invariants of the grade config (plan step 2.1): a new grade is added by
 * config and content only, so everything it names must exist and fit.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  validateCategories,
  validateCauldron,
  validateDictionary,
  validateTrainIncidents,
} from '#lib/content/validate.js';
import { ENGLISH_GAME_DEFS, isPlayable, MATH_GAME_DEFS, WORLD_GAME_DEFS } from './games.js';
import type { Category } from '#lib/content/types.js';
import type { EnglishGame, GameDef, MathSection, WorldGame } from './games.js';
import {
  GRADES,
  type EnglishGrade,
  type GradeSubject,
  type MathContent,
  type WorldContent,
} from './grades.js';
import { GRADE_IDS, gradeContent, gradeGames, gradeVariants, isGradeId } from './index.js';
import { gradeSettingsDef } from '#lib/state/settings.svelte.js';
import { SUBJECT_SETTINGS } from './settings.js';
import type { SettingDef } from './types.js';

const STATIC = join(import.meta.dirname, '..', '..', '..', 'static');

const VALIDATORS: Record<string, (data: unknown) => unknown> = {
  words: validateCategories,
  dictionary: validateDictionary,
  cauldron: validateCauldron,
  trainIncidents: validateTrainIncidents,
};

/** Content a game cannot run without. */
const NEEDS: {
  english: Partial<Record<EnglishGame | '*', (keyof EnglishGrade['content'])[]>>;
  math: Partial<Record<MathSection | '*', MathContent[]>>;
  world: Partial<Record<WorldGame | '*', WorldContent[]>>;
} = {
  english: { '*': ['words'], speech: ['dictionary'] },
  math: { cauldron: ['cauldron'], train: ['trainIncidents'] },
  world: {},
};

/** Lowest allowed maximum of a number setting, whatever a grade says. */
const MIN_MAX: Record<string, number> = {
  // A recipe needs ingredients summing to at least its ingredient count + 1 (up to 4 + 1).
  'cauldron-max': 5,
};

const REGISTRIES: Record<GradeSubject['subject'], readonly GameDef[]> = {
  english: ENGLISH_GAME_DEFS,
  math: MATH_GAME_DEFS,
  world: WORLD_GAME_DEFS,
};
const registryOf = (s: GradeSubject) => REGISTRIES[s.subject];

describe('grade config', () => {
  it('has unique, URL-safe grade ids and names', () => {
    expect(new Set(GRADE_IDS).size).toBe(GRADES.length);
    for (const g of GRADES) {
      expect(g.id, g.id).toMatch(/^[0-9a-z-]+$/);
      expect(g.name.trim(), g.id).not.toBe('');
    }
    expect(isGradeId('1')).toBe(true);
    expect(isGradeId('9')).toBe(false);
  });

  for (const grade of GRADES) {
    describe(`grade ${grade.id}`, () => {
      const subjects: readonly GradeSubject[] = grade.subjects;

      it('lists each subject once', () => {
        const ids = subjects.map((s) => s.subject);
        expect(new Set(ids).size).toBe(ids.length);
      });

      for (const entry of subjects) {
        describe(entry.subject, () => {
          const registry = registryOf(entry);

          it('enables only registered games and variants, each once', () => {
            const ids = entry.games.map((g) => g.id);
            expect(new Set(ids).size, 'duplicate game').toBe(ids.length);
            expect(ids.length).toBeGreaterThan(0);
            for (const game of entry.games) {
              const def = registry.find((d) => d.slug === game.id);
              expect(def, game.id).toBeDefined();
              for (const v of game.variants ?? [])
                expect(def?.variants ?? [], `${game.id}: ${v}`).toContain(v);
              if (game.variants)
                expect(game.variants.length, `${game.id}: no variant`).toBeGreaterThan(0);
            }
            expect(gradeGames(grade.id, entry.subject).map((d) => d.slug)).toEqual(ids);
          });

          it('has every content file its games need, and each exists and validates', () => {
            const content: Record<string, string | undefined> = { ...entry.content };
            const needs: Partial<Record<string, string[]>> = NEEDS[entry.subject];
            const needed = new Set([
              ...(needs['*'] ?? []),
              ...entry.games.flatMap((g) => needs[g.id] ?? []),
            ]);
            for (const kind of needed) expect(content[kind], kind).toBeDefined();
            for (const [kind, path] of Object.entries(content)) {
              if (!path) continue;
              const file = join(STATIC, path);
              expect(existsSync(file), path).toBe(true);
              expect(
                () => VALIDATORS[kind](JSON.parse(readFileSync(file, 'utf8'))),
                path,
              ).not.toThrow();
            }
          });

          if (entry.subject === 'english') {
            const english = entry;
            it('lets every category play every enabled game', () => {
              const file = join(STATIC, english.content.words);
              const categories = JSON.parse(readFileSync(file, 'utf8')) as Category[];
              const unplayable = categories.flatMap((c) =>
                gradeGames(grade.id, 'english')
                  .filter((game) => !isPlayable(game, c.words))
                  .map((game) => `${c.id}: ${game.slug}`),
              );
              expect(unplayable).toEqual([]);
            });
          }

          it('keeps related settings consistent with the overrides (train: min <= max)', () => {
            // The definitions the app uses: one merge, in gradeSettingsDef.
            const { settings: defs, groups = [] } = gradeSettingsDef(grade.id, entry.subject);
            const defaults = Object.fromEntries(
              Object.entries(defs).map(([id, def]) => [id, def.default]),
            );
            for (const group of groups) {
              // Reading the defaults must not change them.
              expect(group.normalize(defaults as never, undefined, defs as never)).toEqual(
                defaults,
              );
            }
          });

          it('overrides only number settings of the subject, inside the registry limits', () => {
            const defs: Record<string, SettingDef> = SUBJECT_SETTINGS[entry.subject].settings;
            for (const [id, override] of Object.entries(entry.settings ?? {})) {
              const def = defs[id];
              expect(def, id).toBeDefined();
              expect(def.kind, `${id}: only number settings take overrides`).toBe('number');
              if (def.kind !== 'number' || !override) continue;
              const merged = { ...def, ...override };
              expect(merged.min, id).toBeGreaterThanOrEqual(def.min);
              expect(merged.max, id).toBeLessThanOrEqual(def.max);
              expect(merged.min, id).toBeLessThanOrEqual(merged.default);
              expect(merged.default, id).toBeLessThanOrEqual(merged.max);
              expect(Number.isInteger(merged.default), id).toBe(true);
              if (id in MIN_MAX) expect(merged.min, id).toBeGreaterThanOrEqual(MIN_MAX[id]);
            }
          });
        });
      }
    });
  }

  it('lets the registry keep the minimum maxima too', () => {
    for (const [id, least] of Object.entries(MIN_MAX)) {
      const def = (SUBJECT_SETTINGS.math.settings as Record<string, SettingDef>)[id];
      expect(def.kind === 'number' && def.min >= least, id).toBe(true);
    }
  });
});

describe('grade lookups', () => {
  it('give grade 1 English and four math games, grade 2 English and math to 100 (D13)', () => {
    expect(gradeGames('1', 'english').map((g) => g.slug)).toEqual(
      ENGLISH_GAME_DEFS.map((g) => g.slug),
    );
    expect(gradeGames('1', 'math').map((g) => g.slug)).toEqual([
      'learn',
      'pyramids',
      'cauldron',
      'train',
    ]);
    expect(gradeVariants('1', 'math', 'pyramids')).toEqual(['addition', 'subtraction', 'mixed']);
    expect(gradeGames('2', 'english').map((g) => g.slug)).toEqual(
      ENGLISH_GAME_DEFS.map((g) => g.slug),
    );
    expect(gradeGames('2', 'math').map((g) => g.slug)).toEqual([
      'pyramids',
      'cauldron',
      'problems',
    ]);
    expect(gradeVariants('2', 'math', 'pyramids')).toEqual(['addition', 'subtraction', 'mixed']);
    expect(gradeVariants('2', 'math', 'learn')).toEqual([]);
    expect(gradeContent('1', 'english', 'words')).toBe('/content/grade-1/english/words.json');
    expect(gradeContent('2', 'english', 'words')).toBe('/content/grade-2/english/words.json');
    expect(() => gradeContent('2', 'math', 'trainIncidents')).toThrow();
  });

  it('give Prvouka with the clock, both faces, to grade 2 only', () => {
    expect(gradeGames('1', 'world')).toEqual([]);
    expect(gradeGames('2', 'world').map((g) => g.slug)).toEqual(['clock']);
    expect(gradeVariants('2', 'world', 'clock')).toEqual(['digital', 'analog']);
  });
});
