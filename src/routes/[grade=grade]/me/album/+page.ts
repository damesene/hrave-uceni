import { redirect } from '@sveltejs/kit';
import type { PageLoad } from './$types';
import { routes } from '#lib/routes.js';
import { gradeProgress } from '#lib/state/shown-progress.js';

/** "Moje album" (A14): only with the account's progress (none loaded yet: "Můj pokrok"). */
export const load: PageLoad = async ({ parent }) => {
  const { grade } = await parent();
  if (!gradeProgress(grade)) redirect(307, routes.me(grade));
  return { title: 'Moje album', titleEmoji: '📒', back: routes.me(grade) };
};
