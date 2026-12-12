import { redirect } from '@sveltejs/kit';
import { isPlayable } from '#lib/curriculum/games.js';
import { gradeGames } from '#lib/curriculum/index.js';
import { gameFromParams, resultFromParams } from '#lib/results.js';
import { routes } from '#lib/routes.js';
import type { PageLoad } from './$types';

/**
 * A results URL no game could have written goes back to the word set's menu.
 * "Play again" is offered for the game the URL names when the grade has it, it
 * ends with a score (not Learn) and the word set can still fill it.
 */
export const load: PageLoad = async ({ params, url, parent }) => {
  const { wordSetId, words } = await parent();
  const menu = routes.english.wordSet(params.grade, wordSetId);
  const result = resultFromParams(url.searchParams);
  if (!result) redirect(307, menu);
  const named = gameFromParams(url.searchParams);
  const def = gradeGames(params.grade, 'english').find((g) => g.slug === named);
  const game = def?.scored && isPlayable(def, words) ? def.slug : null;
  return { result, game, back: menu, play: true };
};
