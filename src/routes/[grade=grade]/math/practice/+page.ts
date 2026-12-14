import { routes } from '#lib/routes.js';
import { requirePractice } from '#lib/state/practice.js';
import type { PageLoad } from './$types';

/** "Procvičit, co mi nejde" in math (A13): the facts that wait, as Příklady. */
export const load: PageLoad = ({ params }) => {
  requirePractice(params.grade, 'math');
  return { play: true, back: routes.me(params.grade), subtitle: '🎯 Procvičování' };
};
