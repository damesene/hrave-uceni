import { redirect } from '@sveltejs/kit';
import type { PageLoad } from './$types';
import { isGradeId } from '#lib/curriculum/index.js';
import { routes } from '#lib/routes.js';
import { account } from '#lib/state/account.svelte.js';

/** Logging in (accounts plan, A6); already logged in, the account's grade. */
export const load: PageLoad = ({ url }) => {
  const profile = account.profile;
  if (profile && isGradeId(profile.grade)) redirect(307, routes.gradeHome(profile.grade));
  const grade = url.searchParams.get('grade');
  return { from: grade && isGradeId(grade) ? grade : null };
};
