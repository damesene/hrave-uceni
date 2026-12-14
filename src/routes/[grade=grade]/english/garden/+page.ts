import { gradeWords } from '#lib/games/practice.js';
import { routes } from '#lib/routes.js';
import { requireWeed } from '#lib/state/garden.js';
import type { PageLoad } from './$types';

/**
 * One weed's question in English (accounts plan, F6b; `?weed=0`,
 * the weed's cell): the Quiz, recorded as `english:quiz:garden-weed-flowerbed-0-1`. The grade's
 * words are the answers' pool. Without a weed: the watering round.
 */
export const load: PageLoad = async ({ params, parent, url }) => {
  const words = gradeWords((await parent()).categories);
  const weed = url.searchParams.get('weed');
  const up = requireWeed(params.grade, 'english', weed, words);
  return {
    play: true,
    back: routes.garden(params.grade),
    subtitle: '🌻 Zahrádka',
    words,
    weed: { area: up.area, col: up.col, row: up.row, item: up.item },
  };
};
