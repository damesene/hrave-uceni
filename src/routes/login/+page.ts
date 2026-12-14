import { redirect } from '@sveltejs/kit';
import type { PageLoad } from './$types';
import { isGradeId } from '#lib/curriculum/index.js';
import { routes } from '#lib/routes.js';
import { account } from '#lib/state/account.svelte.js';
import { storedGrade } from '#lib/state/grade.svelte.js';

/**
 * Logging in (accounts plan, A6); already logged in, back to the grade it
 * came from (or the start, which goes to the stored grade): an account has
 * no grade of its own.
 */
export const load: PageLoad = ({ url }) => {
  const grade = url.searchParams.get('grade');
  const from = grade && isGradeId(grade) ? grade : null;
  if (account.loggedIn) redirect(307, from ? routes.gradeHome(from) : routes.home());
  // One level up: the grade the child came from (or the stored one), else the picker.
  const home = from ?? storedGrade.value;
  return {
    from,
    title: 'Přihlášení',
    titleEmoji: '🔑',
    back: home ? routes.gradeHome(home) : routes.grades(),
  };
};
