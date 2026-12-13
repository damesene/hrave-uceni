import { routes } from '#lib/routes.js';
import { requireGardenRound } from '#lib/state/garden.js';
import type { PageLoad } from './$types';

/** The garden's watering round in Prvouka (F6b), or one weed's question: the clock, `world:clock:garden`. */
export const load: PageLoad = ({ params, url }) => {
  const weed = url.searchParams.get('weed');
  requireGardenRound(params.grade, 'world', weed);
  return { play: true, back: routes.garden(params.grade), subtitle: '🌻 Zahrádka', weed };
};
