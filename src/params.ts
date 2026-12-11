/**
 * Route param matchers (SvelteKit `src/params`): a URL whose segment is not
 * one of these values matches no route and shows the 404 page.
 *
 * Node loads this file on its own during the build (no Vite, so no `#lib`
 * imports): the lists are repeated here, and src/params.test.ts checks they
 * equal the registry's (src/lib/curriculum/games.ts).
 */
import { defineParams } from '@sveltejs/kit/params';

export const ENGLISH_GAME_SLUGS = [
  'learn',
  'pexeso',
  'quiz',
  'truefalse',
  'chain',
  'speech',
] as const;
export const ARITHMETIC_KIND_SLUGS = ['addition', 'subtraction'] as const;
export const PYRAMID_KIND_SLUGS = ['addition', 'subtraction', 'mixed'] as const;

function oneOf<T extends string>(values: readonly T[]) {
  return (param: string): T | undefined => values.find((v) => v === param);
}

export const params = defineParams({
  englishGame: oneOf(ENGLISH_GAME_SLUGS),
  arithmeticKind: oneOf(ARITHMETIC_KIND_SLUGS),
  pyramidKind: oneOf(PYRAMID_KIND_SLUGS),
});
