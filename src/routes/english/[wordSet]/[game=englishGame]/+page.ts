import { redirect } from '@sveltejs/kit';
import { loadContent } from '#lib/content/load.js';
import { CONTENT } from '#lib/content/paths.js';
import { validateDictionary } from '#lib/content/validate.js';
import { ENGLISH_GAME_DEFS, isPlayable } from '#lib/curriculum/games.js';
import { GRADE, routes } from '#lib/routes.js';
import type { PageLoad } from './$types';

/**
 * A game of a word set. A word set too small for the game (its menu card is
 * disabled) goes back to the menu; Speech also gets the dictionary (it
 * recognises homophones by IPA).
 */
export const load: PageLoad = async ({ params, parent, fetch }) => {
  const { words, wordSetId } = await parent();
  const menu = routes.english.wordSet(GRADE, wordSetId);
  const def = ENGLISH_GAME_DEFS.find((g) => g.slug === params.game)!;
  if (!isPlayable(def, words)) redirect(307, menu);
  return {
    game: params.game,
    back: menu,
    dictionary:
      params.game === 'speech'
        ? await loadContent(fetch, CONTENT.dictionary, validateDictionary)
        : [],
  };
};
