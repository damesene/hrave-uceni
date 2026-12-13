/**
 * "Moje album" and "✨ Něco nového" in the app (accounts plan, A12, A14, F5):
 * the grade's pages from its config and words, their stickers from the
 * progress shown (`account.shown`, so no request), and where the suggestion
 * leads. The logic is the pure `#lib/progress/album.js`. Only logged in (in
 * any grade: a word known in another grade is a sticker here if this grade
 * has it); otherwise null.
 */
import type { ResolvedPathname } from '$app/types';
import type { Category } from '#lib/content/types.js';
import { gameDef, isPlayable, type MathSection } from '#lib/curriculum/games.js';
import {
  gradeGames,
  gradeHasSubject,
  gradeSubjects,
  gradeVariants,
} from '#lib/curriculum/index.js';
import type { IconId } from '#lib/icons/icons.js';
import {
  albumPages,
  albumSummary,
  clockPages,
  englishPages,
  mathPages,
  stickerItems,
  suggestNew,
  type AlbumPage,
  type AlbumPageDef,
  type Suggestion,
} from '#lib/progress/album.js';
import { czechPlural } from '#lib/games/world/clock.js';
import type { ProgressFile } from '#lib/progress/files.js';
import { routes, type Grade } from '#lib/routes.js';
import { gradeSettingsDef } from './settings.svelte.js';
import { gradeProgress } from './shown-progress.js';

/** The setting giving each math game's largest number. */
const MATH_MAX: Record<MathSection, string> = {
  learn: 'learn-max',
  pyramids: 'pyramid-max',
  cauldron: 'cauldron-max',
  train: 'train-max',
  problems: 'problems-result-max',
};

/** The largest number the grade's math games use by default (grade 1: 20, grade 2: 100). */
export function mathReach(grade: Grade): number {
  const defs = gradeSettingsDef(grade, 'math').settings as Record<string, { default?: unknown }>;
  return Math.max(
    10,
    ...gradeGames(grade, 'math').map((g) => Number(defs[MATH_MAX[g.slug]]?.default ?? 0)),
  );
}

/** The album pages of a grade, in subject order. */
export function albumDefs(
  grade: Grade,
  categories: readonly Category[],
  progress: Pick<ProgressFile, 'items'>,
): AlbumPageDef[] {
  return gradeSubjects(grade).flatMap((s) => {
    if (s.id === 'english') return englishPages(categories);
    if (s.id === 'math') return mathPages(mathReach(grade), new Set(stickerItems(progress).keys()));
    return clockPages(gradeVariants(grade, 'world', 'clock'));
  });
}

/** The grade's album with its stickers, or null (logged out). */
export function gradeAlbum(grade: Grade, categories: readonly Category[]): AlbumPage[] | null {
  const progress = gradeProgress(grade);
  if (!progress) return null;
  return albumPages(progress, albumDefs(grade, categories, progress), Date.now());
}

/** The album tile's counts, or null. */
export function albumCounts(grade: Grade, categories: readonly Category[]) {
  const album = gradeAlbum(grade, categories);
  return album && albumSummary(album);
}

/** What the "✨ Něco nového" tile shows and where it leads. */
export interface NewThing {
  href: ResolvedPathname;
  name: string;
  /** A game's icon or a unit's emoji. */
  icon?: IconId;
  emoji?: string;
  /** The line under the name. */
  line: string;
  suggestion: Suggestion;
}

/** The suggestion of the tile, or null (logged out, nothing sensible). */
export function newThing(grade: Grade, categories: readonly Category[]): NewThing | null {
  const progress = gradeProgress(grade);
  if (!progress) return null;
  const units = gradeHasSubject(grade, 'english') ? categories : [];
  const suggestion = suggestNew(
    progress,
    {
      games: gradeSubjects(grade).flatMap((s) =>
        gradeGames(grade, s.id).map((g) => ({ subject: s.id, slug: g.slug })),
      ),
      units: units.map((u) => ({ id: u.id, words: u.words.map((w) => w.id) })),
      canPlay: (slug, unit) =>
        isPlayable(gameDef('english', slug), units.find((u) => u.id === unit)?.words ?? []),
    },
    Date.now(),
  );
  if (!suggestion) return null;
  if (suggestion.kind === 'unit') {
    const unit = units.find((u) => u.id === suggestion.id)!;
    return {
      href: routes.english.wordSet(grade, unit.id),
      name: unit.name,
      emoji: unit.icon,
      line: suggestion.fresh ? 'Nová lekce' : 'Tady se ještě něco naučíš',
      suggestion,
    };
  }
  const game = gameDef(suggestion.subject, suggestion.slug);
  const unit = units.find((u) => u.id === suggestion.unit);
  const href =
    suggestion.subject === 'english'
      ? routes.english.game(grade, unit!.id, game.slug as Parameters<typeof routes.english.game>[2])
      : suggestion.subject === 'math'
        ? routes.math.section(grade, game.slug as MathSection)
        : routes.world.section(grade, game.slug as Parameters<typeof routes.world.section>[1]);
  return {
    href,
    name: game.name,
    icon: game.icon,
    line: unit ? `Nová hra · ${unit.name.split(' – ')[0]}` : 'Nová hra',
    suggestion,
  };
}

/** "1 nálepka", "3 nálepky", "42 nálepek" (the number never wraps apart from it). */
export const stickerCount = (n: number): string =>
  `${n}\u00a0${czechPlural(n, ['nálepka', 'nálepky', 'nálepek'])}`;
