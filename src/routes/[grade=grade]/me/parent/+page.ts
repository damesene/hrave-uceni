import { redirect } from '@sveltejs/kit';
import type { PageLoad } from './$types';
import type { Category } from '#lib/content/types.js';
import { loadContent } from '#lib/content/load.js';
import { validateCategories } from '#lib/content/validate.js';
import { gradeContent, gradeHasSubject } from '#lib/curriculum/index.js';
import { routes } from '#lib/routes.js';
import { account } from '#lib/state/account.svelte.js';

/**
 * The parent view (accounts plan, A19, F3): logged in, in the account's
 * grade (games are stored there only). The grade's English words come from
 * the static content, as the English pages load them (the item names and
 * 🔊); nothing here calls the API: the page does, once unlocked.
 */
export const load: PageLoad = async ({ parent, fetch }) => {
  const { grade } = await parent();
  const profile = account.profile;
  if (!profile) redirect(307, routes.gradeHome(grade));
  if (profile.grade !== grade) redirect(307, routes.me(grade));
  let categories: Category[] = [];
  if (gradeHasSubject(grade, 'english')) {
    try {
      categories = await loadContent(
        fetch,
        gradeContent(grade, 'english', 'words'),
        validateCategories,
      );
    } catch {
      // Without the words the items show their ids; the view still works.
    }
  }
  return { categories };
};
