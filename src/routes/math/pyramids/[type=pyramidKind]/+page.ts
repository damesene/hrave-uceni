import { KIND_NAMES } from '#lib/curriculum/games.js';
import { GRADE, routes } from '#lib/routes.js';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ params, parent }) => {
  const section = (await parent()).subtitle;
  const kind = KIND_NAMES[params.type];
  return {
    back: routes.math.section(GRADE, 'pyramids'),
    subtitle: kind ? `${section}: ${kind}` : section,
  };
};
