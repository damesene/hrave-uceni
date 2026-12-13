import type { PageLoad } from './$types';
import { routes } from '#lib/routes.js';
import { storedGrade } from '#lib/state/grade.svelte.js';

/** The grade picker (D11): back to the stored grade's home; before the first choice, none. */
export const load: PageLoad = () => {
  const stored = storedGrade.value;
  return {
    title: 'Výběr třídy',
    titleEmoji: '🎒',
    back: stored ? routes.gradeHome(stored) : null,
  };
};
