import { gradeWords } from '#lib/games/practice.js';
import { routes } from '#lib/routes.js';
import { requirePractice } from '#lib/state/practice.js';
import type { PageLoad } from './$types';

/**
 * "Procvičit, co mi nejde" in English (A13): the words that wait, as the Quiz,
 * each in the direction it waits in. The grade's words are the answers' pool.
 */
export const load: PageLoad = async ({ params, parent }) => {
  const words = gradeWords((await parent()).categories);
  requirePractice(params.grade, 'english', words);
  return { play: true, back: routes.me(params.grade), subtitle: '🎯 Procvičování', words };
};
