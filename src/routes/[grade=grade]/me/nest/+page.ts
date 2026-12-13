import type { PageLoad } from './$types';
import { routes } from '#lib/routes.js';

/** The owl's nest (accounts plan, A18, F6), opened from the owl's tree in her world: its header, with the acorns. */
export const load: PageLoad = async ({ parent }) => {
  const { grade } = await parent();
  return {
    title: 'Hnízdo',
    titleEmoji: '🪺',
    back: routes.garden(grade, { place: 'nest' }),
    balance: true,
    wide: true,
  };
};
