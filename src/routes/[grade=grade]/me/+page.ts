import { redirect } from '@sveltejs/kit';
import type { PageLoad } from './$types';
import { routes } from '#lib/routes.js';
import { account } from '#lib/state/account.svelte.js';

/** "Můj pokrok" (accounts plan, A12; F1 shows the name and logging out). Logged out: the grade. */
export const load: PageLoad = async ({ parent }) => {
  const { grade } = await parent();
  if (!account.loggedIn) redirect(307, routes.gradeHome(grade));
  return {};
};
