/**
 * Every URL the app navigates to, built with `resolve()` from route ids, so
 * links are type-checked against the routes and pass
 * `svelte/no-navigation-without-resolve`. Components never
 * import this: route pages and layouts navigate (plan 4.4).
 */
import { resolve } from '$app/paths';
import { CUSTOM_WORD_SET } from '#lib/content/types.js';
import type { ResolvedPathname } from '$app/types';
import {
  ENGLISH_GAMES,
  type EnglishGame,
  type MathSection,
  type WorldGame,
} from '#lib/curriculum/games.js';
import type { ArithmeticKind } from '#lib/games/math/arithmetic.js';
import type { PyrType as PyramidKind } from '#lib/games/math/pyramid.js';
import type { ClockKind } from '#lib/games/world/clock.js';
import type { GradeId } from '#lib/curriculum/grades.js';
import type { SubjectId } from '#lib/curriculum/types.js';
import { resultToParams, type GameResult } from '#lib/results.js';

/** A configured grade (D1): the first URL segment of every subject page. */
export type Grade = GradeId;

/**
 * A category id, or `custom` for the custom selection (as `data.wordSetId`).
 * `resolve()` does not encode params; category ids are URL-safe
 * (`URL_SAFE_ID_PATTERN`); `custom`, `practice` and `garden` are reserved by the validator.
 */
export type WordSetId = string;

export { CUSTOM_WORD_SET };

const query = (result: GameResult, game?: EnglishGame) => resultToParams(result, game).toString();

export const routes = {
  home: (): ResolvedPathname => resolve('/'),
  /** The grade picker. */
  grades: (): ResolvedPathname => resolve('/grades'),
  /** Logging in (accounts plan, A6); `grade` is where "Hrát bez přihlášení" leads back. */
  login: (grade?: Grade): ResolvedPathname =>
    grade ? resolve(`/login?grade=${grade}`) : resolve('/login'),
  /** "Můj pokrok" of a logged-in child. */
  me: (grade: Grade): ResolvedPathname => resolve('/[grade=grade]/me', { grade }),
  /** The parent view of a logged-in child (accounts plan, A19). */
  parent: (grade: Grade): ResolvedPathname => resolve('/[grade=grade]/me/parent', { grade }),
  /**
   * "Moje album" (accounts plan, A14): its pages, one subject's at a time
   * (`subject`: its tab, else the one played last), and one page
   * (`english-unit1`, `math-add-10`).
   */
  album: (grade: Grade, subject?: SubjectId): ResolvedPathname =>
    subject
      ? resolve(`/[grade=grade]/me/album?subject=${subject}`, { grade })
      : resolve('/[grade=grade]/me/album', { grade }),
  albumPage: (grade: Grade, page: string): ResolvedPathname =>
    resolve('/[grade=grade]/me/album/[page]', { grade, page }),
  /** "Kamarádi": the animals and the gifts and sets, the book by the owl's tree in her world. */
  friends: (grade: Grade): ResolvedPathname => resolve('/[grade=grade]/me/friends', { grade }),
  /** "Procvičit, co mi nejde" of a subject (accounts plan, A13): inside the subject, with its header. */
  practice: (grade: Grade, subject: SubjectId): ResolvedPathname =>
    ({
      english: resolve('/[grade=grade]/english/practice', { grade }),
      math: resolve('/[grade=grade]/math/practice', { grade }),
      world: resolve('/[grade=grade]/world/practice', { grade }),
    })[subject],
  /**
   * The owl's world (the garden, the animals' feeding places, the nest tree):
   * `place` the place shown first; `filled` after a watering round (the can
   * at that place's bed with a hint).
   */
  garden: (grade: Grade, focus?: { place: string; filled?: boolean }): ResolvedPathname => {
    if (!focus) return resolve('/[grade=grade]/me/garden', { grade });
    const q = `place=${encodeURIComponent(focus.place)}${focus.filled ? '&filled=1' : ''}`;
    return resolve(`/[grade=grade]/me/garden?${q}`, { grade });
  },
  /**
   * The garden's watering round ("💧 Zalít", "Garden v2"): one round across
   * the grade's subjects, each question in its own game.
   */
  gardenWater: (grade: Grade): ResolvedPathname =>
    resolve('/[grade=grade]/me/garden/water', { grade }),
  /** One weed's question (F6b): inside the item's subject, with its header, like practice; `weed` its cell (`flowerbed-0-1`). */
  weed: (grade: Grade, subject: SubjectId, weed: string): ResolvedPathname => {
    const w = encodeURIComponent(weed);
    if (subject === 'english') return resolve(`/[grade=grade]/english/garden?weed=${w}`, { grade });
    if (subject === 'math') return resolve(`/[grade=grade]/math/garden?weed=${w}`, { grade });
    return resolve(`/[grade=grade]/world/garden?weed=${w}`, { grade });
  },
  /** The owl's nest and shop (accounts plan, A18, F6; the 🪺 tile on "Můj pokrok"). */
  nest: (grade: Grade, focus?: { tab: string } | { item: string }): ResolvedPathname => {
    if (!focus) return resolve('/[grade=grade]/me/nest', { grade });
    // A tab opened, or a thing shown on its tab (the owl's thought bubble).
    if ('tab' in focus)
      return resolve(`/[grade=grade]/me/nest?tab=${encodeURIComponent(focus.tab)}`, { grade });
    return resolve(`/[grade=grade]/me/nest?item=${encodeURIComponent(focus.item)}`, { grade });
  },
  /** The subjects of a grade. */
  gradeHome: (grade: Grade): ResolvedPathname => resolve('/[grade=grade]', { grade }),
  subjectHome: (grade: Grade, subject: SubjectId): ResolvedPathname =>
    ({ english: routes.english.home, math: routes.math.home, world: routes.world.home })[subject](
      grade,
    ),

  english: {
    home: (grade: Grade): ResolvedPathname => resolve('/[grade=grade]/english', { grade }),
    /** The custom word picker. */
    picker: (grade: Grade): ResolvedPathname =>
      resolve('/[grade=grade]/english/custom/select', { grade }),
    /** The game menu of a word set (`custom`: of the last custom selection). */
    wordSet: (grade: Grade, wordSet: WordSetId): ResolvedPathname =>
      resolve('/[grade=grade]/english/[wordSet]', { grade, wordSet }),
    game: (grade: Grade, wordSet: WordSetId, game: EnglishGame): ResolvedPathname =>
      resolve('/[grade=grade]/english/[wordSet]/[game=englishGame]', { grade, wordSet, game }),
    /** Every game's link for a word set's menu. */
    gameLinks: (grade: Grade, wordSet: WordSetId): Record<EnglishGame, ResolvedPathname> =>
      Object.fromEntries(
        ENGLISH_GAMES.map((game) => [game, routes.english.game(grade, wordSet, game)]),
      ) as Record<EnglishGame, ResolvedPathname>,
    /** The results of `game` (named in the URL, so "play again" knows it). */
    results: (
      grade: Grade,
      wordSet: WordSetId,
      result: GameResult,
      game?: EnglishGame,
    ): ResolvedPathname =>
      resolve(`/[grade=grade]/english/[wordSet]/results?${query(result, game)}`, {
        grade,
        wordSet,
      }),
  },

  math: {
    home: (grade: Grade): ResolvedPathname => resolve('/[grade=grade]/math', { grade }),
    section: (grade: Grade, section: MathSection): ResolvedPathname =>
      resolve(`/[grade=grade]/math/${section}`, { grade }),
    learn: (grade: Grade, kind: ArithmeticKind): ResolvedPathname =>
      resolve('/[grade=grade]/math/learn/[type=arithmeticKind]', { grade, type: kind }),
    pyramid: (grade: Grade, kind: PyramidKind): ResolvedPathname =>
      resolve('/[grade=grade]/math/pyramids/[type=pyramidKind]', { grade, type: kind }),
    cauldron: (grade: Grade): ResolvedPathname =>
      resolve('/[grade=grade]/math/cauldron/play', { grade }),
    train: (grade: Grade): ResolvedPathname => resolve('/[grade=grade]/math/train/play', { grade }),
    problems: (grade: Grade): ResolvedPathname =>
      resolve('/[grade=grade]/math/problems/play', { grade }),
  },

  world: {
    home: (grade: Grade): ResolvedPathname => resolve('/[grade=grade]/world', { grade }),
    /** A game's menu (its settings and variants). */
    section: (grade: Grade, game: WorldGame): ResolvedPathname =>
      resolve(`/[grade=grade]/world/${game}`, { grade }),
    clock: (grade: Grade, kind: ClockKind): ResolvedPathname =>
      resolve('/[grade=grade]/world/clock/[type=clockKind]', { grade, type: kind }),
  },
};
