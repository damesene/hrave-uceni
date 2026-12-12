import { KIND_NAMES } from '#lib/curriculum/games.js';
import { requireVariant } from '#lib/grade-guard.js';
import { routes } from '#lib/routes.js';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ params, parent }) => {
  requireVariant(params.grade, 'math', 'pyramids', params.type);
  const section = (await parent()).subtitle;
  const kind = KIND_NAMES[params.type];
  return {
    // A game: the plain sky, no motif (SubjectLayout).
    play: true,
    back: routes.math.section(params.grade, 'pyramids'),
    subtitle: kind ? `${section}: ${kind}` : section,
  };
};
