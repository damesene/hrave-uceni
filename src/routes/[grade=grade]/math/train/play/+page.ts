import { loadContent } from '#lib/content/load.js';
import { validateTrainIncidents } from '#lib/content/validate.js';
import { gradeContent } from '#lib/curriculum/index.js';
import { requireGame } from '#lib/grade-guard.js';
import { routes } from '#lib/routes.js';
import type { PageLoad } from './$types';

// The guard runs here too: this load does not wait for the section layout's guard.
export const load: PageLoad = async ({ params, fetch }) => {
  requireGame(params.grade, 'math', 'train');
  return {
    // A game: the plain sky, no motif (SubjectLayout).
    play: true,
    back: routes.math.section(params.grade, 'train'),
    incidents: await loadContent(
      fetch,
      gradeContent(params.grade, 'math', 'trainIncidents'),
      validateTrainIncidents,
    ),
  };
};
