import { redirect } from '@sveltejs/kit';
import type { LayoutLoad } from './$types';
import { loadContent } from '#lib/content/load.js';
import type { Category } from '#lib/content/types.js';
import { validateCategories } from '#lib/content/validate.js';
import { gradeContent, gradeHasSubject } from '#lib/curriculum/index.js';
import { routes } from '#lib/routes.js';
import { account } from '#lib/state/account.svelte.js';

/**
 * "Můj pokrok" and "Moje album" (accounts plan, A12, A14). Logged out: the
 * grade. The grade's English words (the album's stickers, "Něco nového"),
 * one static file loaded once for every page below, never an API request.
 */
export const load: LayoutLoad = async ({ parent, fetch }) => {
  const { grade } = await parent();
  if (!account.loggedIn) redirect(307, routes.gradeHome(grade));
  const categories: Category[] = gradeHasSubject(grade, 'english')
    ? await loadContent(fetch, gradeContent(grade, 'english', 'words'), validateCategories)
    : [];
  return { categories };
};
