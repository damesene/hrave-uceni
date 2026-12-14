import type { PageLoad } from './$types';
import { routes } from '#lib/routes.js';

/** "Kamarádi" (F6b), the friends' book by the owl's tree: back to her world at the tree. */
export const load: PageLoad = async ({ parent }) => {
  const { grade } = await parent();
  return { title: 'Kamarádi', titleEmoji: '📖', back: routes.garden(grade, { place: 'nest' }) };
};
