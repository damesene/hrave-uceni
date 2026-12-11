import { redirect } from '@sveltejs/kit';
import { routes } from '#lib/routes.js';
import { storedGrade } from '#lib/state/grade.svelte.js';
import type { PageLoad } from './$types';

/** The start page: the chosen grade, or the grade picker before the first choice. */
export const load: PageLoad = () => {
  const grade = storedGrade.value;
  redirect(307, grade ? routes.gradeHome(grade) : routes.grades());
};
