import { routes } from '#lib/routes.js';
import { requireWeed } from '#lib/state/garden.js';
import type { PageLoad } from './$types';

/** One weed's question in math (F6b): Příklady, `math:problems:garden-weed`; without one, the watering round. */
export const load: PageLoad = ({ params, url }) => {
  const weed = url.searchParams.get('weed');
  requireWeed(params.grade, 'math', weed);
  return { play: true, back: routes.garden(params.grade), subtitle: '🌻 Zahrádka', weed };
};
