import type { PageLoad } from './$types';
import { requireGarden } from '#lib/state/garden.js';
import { routes } from '#lib/routes.js';

/**
 * The feeder, the friends' wishes and the sets (accounts plan, F6b): all in
 * the wallet loaded at the app start (no request), the same in every grade.
 */
export const load: PageLoad = async ({ parent }) => {
  const { grade } = await parent();
  requireGarden(grade);
  return {
    title: 'Krmítko',
    titleEmoji: '🐦',
    back: routes.nest(grade),
    balance: true,
    wide: true,
  };
};
