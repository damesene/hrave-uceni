/**
 * Every URL the app navigates to, built with `resolve()` from route ids, so
 * links are type-checked against the routes and pass
 * `svelte/no-navigation-without-resolve`. Components never
 * import this: route pages and layouts navigate (plan 4.4).
 */
import { resolve } from '$app/paths';
import { CUSTOM_WORD_SET } from '#lib/content/types.js';
import type { ResolvedPathname } from '$app/types';
import { ENGLISH_GAMES, type EnglishGame, type MathSection } from '#lib/curriculum/games.js';
import type { ArithmeticKind } from '#lib/games/math/arithmetic.js';
import type { PyrType as PyramidKind } from '#lib/games/math/pyramid.js';
import type { SubjectId } from '#lib/curriculum/types.js';
import { resultToParams, type GameResult } from '#lib/results.js';

/** School grade. Only grade 1 exists until Phase 2; every builder takes it already. */
export type Grade = '1';
export const GRADE: Grade = '1';

/**
 * A category id, or `custom` for the custom selection (as `data.wordSetId`).
 * `resolve()` does not encode params; category ids are URL-safe
 * (`URL_SAFE_ID_PATTERN`) and `custom` is reserved by the validator.
 */
export type WordSetId = string;

export { CUSTOM_WORD_SET };

const query = (result: GameResult) => resultToParams(result).toString();

/** Every subject's start page (a Record, so a new subject cannot be missed). */
const SUBJECT_HOMES: Record<SubjectId, () => ResolvedPathname> = {
  english: () => resolve('/english'),
  math: () => resolve('/math'),
};

export const routes = {
  home: (): ResolvedPathname => resolve('/'),
  subjectHome: (_grade: Grade, subject: SubjectId): ResolvedPathname => SUBJECT_HOMES[subject](),

  english: {
    home: (_grade: Grade): ResolvedPathname => resolve('/english'),
    /** The custom word picker. */
    picker: (_grade: Grade): ResolvedPathname => resolve('/english/custom/select'),
    /** The game menu of a word set (`custom`: of the last custom selection). */
    wordSet: (_grade: Grade, wordSet: WordSetId): ResolvedPathname =>
      resolve('/english/[wordSet]', { wordSet }),
    game: (_grade: Grade, wordSet: WordSetId, game: EnglishGame): ResolvedPathname =>
      resolve('/english/[wordSet]/[game=englishGame]', { wordSet, game }),
    /** Every game's link for a word set's menu. */
    gameLinks: (grade: Grade, wordSet: WordSetId): Record<EnglishGame, ResolvedPathname> =>
      Object.fromEntries(
        ENGLISH_GAMES.map((game) => [game, routes.english.game(grade, wordSet, game)]),
      ) as Record<EnglishGame, ResolvedPathname>,
    results: (_grade: Grade, wordSet: WordSetId, result: GameResult): ResolvedPathname =>
      resolve(`/english/[wordSet]/results?${query(result)}`, { wordSet }),
  },

  math: {
    home: (_grade: Grade): ResolvedPathname => resolve('/math'),
    section: (_grade: Grade, section: MathSection): ResolvedPathname => resolve(`/math/${section}`),
    learn: (_grade: Grade, kind: ArithmeticKind): ResolvedPathname =>
      resolve('/math/learn/[type=arithmeticKind]', { type: kind }),
    pyramid: (_grade: Grade, kind: PyramidKind): ResolvedPathname =>
      resolve('/math/pyramids/[type=pyramidKind]', { type: kind }),
    cauldron: (_grade: Grade): ResolvedPathname => resolve('/math/cauldron/play'),
    train: (_grade: Grade): ResolvedPathname => resolve('/math/train/play'),
  },
};
