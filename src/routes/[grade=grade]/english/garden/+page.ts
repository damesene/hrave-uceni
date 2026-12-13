import { gradeWords } from '#lib/games/practice.js';
import { routes } from '#lib/routes.js';
import { requireWeed } from '#lib/state/garden.js';
import type { PageLoad } from './$types';

/**
 * One weed's question in English (accounts plan, F6b; `?weed=en%3Abag%3Acs-en`,
 * its item): the Quiz, recorded as `english:quiz:garden-weed`. The grade's
 * words are the answers' pool. Without a weed: the watering round.
 */
export const load: PageLoad = async ({ params, parent, url }) => {
  const words = gradeWords((await parent()).categories);
  const weed = url.searchParams.get('weed');
  requireWeed(params.grade, 'english', weed, words);
  return { play: true, back: routes.garden(params.grade), subtitle: '🌻 Zahrádka', words, weed };
};
