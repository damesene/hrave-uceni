import { routes } from '#lib/routes.js';
import { requirePractice } from '#lib/state/practice.js';
import type { PageLoad } from './$types';

/** "Procvičit, co mi nejde" in Prvouka (A13): the kinds of clock tasks that wait, as the clock. */
export const load: PageLoad = ({ params }) => {
  requirePractice(params.grade, 'world');
  return { play: true, back: routes.me(params.grade), subtitle: '🎯 Procvičování' };
};
