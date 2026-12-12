import { gameDef } from '#lib/curriculum/games.js';
import { requireGame } from '#lib/grade-guard.js';
import { routes } from '#lib/routes.js';
import type { LayoutLoad } from './$types';

/** The clock game: enabled in the grade (D6); its menu goes back to the Prvouka menu. */
export const load: LayoutLoad = ({ params }) => {
  requireGame(params.grade, 'world', 'clock');
  return {
    back: routes.world.home(params.grade),
    subtitle: 'Kolik je hodin?',
    subtitleIcon: gameDef('world', 'clock').icon,
  };
};
