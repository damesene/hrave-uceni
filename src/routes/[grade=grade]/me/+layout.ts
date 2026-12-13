import { redirect } from '@sveltejs/kit';
import type { LayoutLoad } from './$types';
import { loadContent } from '#lib/content/load.js';
import type { Category } from '#lib/content/types.js';
import { validateCategories } from '#lib/content/validate.js';
import { gradeContent, gradeHasSubject } from '#lib/curriculum/index.js';
import { routes } from '#lib/routes.js';
import { account } from '#lib/state/account.svelte.js';

/**
 * "Můj pokrok", "Moje album" and the parent view (accounts plan, A12, A14,
 * A19). Logged out: the grade. The grade's English words (the album's
 * stickers, "Něco nového", the parent view's rows), one static file loaded
 * once for every page below, never an API request. The nest (A18) is a
 * standalone demo until F6 wires it to the account: no login, no words.
 */
export const load: LayoutLoad = async ({ parent, fetch, route }) => {
  const { grade } = await parent();
  if (route.id === '/[grade=grade]/me/nest') return { categories: [] as Category[] };
  if (!account.loggedIn) redirect(307, routes.gradeHome(grade));
  const categories: Category[] = gradeHasSubject(grade, 'english')
    ? await loadContent(fetch, gradeContent(grade, 'english', 'words'), validateCategories)
    : [];
  return { categories };
};
