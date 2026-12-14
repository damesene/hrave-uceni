import { routes } from '#lib/routes.js';
import { requireWeed } from '#lib/state/garden.js';
import type { PageLoad } from './$types';

/** One weed's question in Prvouka (F6b): the clock, `world:clock:garden-weed-flowerbed-0-1`; without one, the watering round. */
export const load: PageLoad = ({ params, url }) => {
  const weed = url.searchParams.get('weed');
  const up = requireWeed(params.grade, 'world', weed);
  return {
    play: true,
    back: routes.garden(params.grade),
    subtitle: '🌻 Zahrádka',
    weed: { area: up.area, col: up.col, row: up.row, item: up.item },
  };
};
