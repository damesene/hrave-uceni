import { requireGame } from '#lib/grade-guard.js';
import { routes } from '#lib/routes.js';
import type { PageLoad } from './$types';

// The guard runs here too: this load does not wait for the section layout's guard.
export const load: PageLoad = ({ params }) => {
  requireGame(params.grade, 'math', 'problems');
  return { back: routes.math.section(params.grade, 'problems'), play: true };
};
