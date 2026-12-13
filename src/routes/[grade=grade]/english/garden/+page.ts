import { gradeWords } from '#lib/games/practice.js';
import { routes } from '#lib/routes.js';
import { requireGardenRound } from '#lib/state/garden.js';
import type { PageLoad } from './$types';

/**
 * The garden's watering round in English (accounts plan, F6b), or one weed's
 * question (`?weed=en%3Abag%3Acs-en`, its item): the Quiz over the words chosen like practice,
 * recorded as `english:quiz:garden`. The grade's words are the answers' pool.
 */
export const load: PageLoad = async ({ params, parent, url }) => {
  const words = gradeWords((await parent()).categories);
  const weed = url.searchParams.get('weed');
  requireGardenRound(params.grade, 'english', weed, words);
  return { play: true, back: routes.garden(params.grade), subtitle: '🌻 Zahrádka', words, weed };
};
