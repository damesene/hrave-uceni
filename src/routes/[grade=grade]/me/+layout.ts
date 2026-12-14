import { redirect } from '@sveltejs/kit';
import type { LayoutLoad } from './$types';
import { loadContent } from '#lib/content/load.js';
import type { Category } from '#lib/content/types.js';
import { validateCategories } from '#lib/content/validate.js';
import { gradeContent, gradeHasSubject } from '#lib/curriculum/index.js';
import { routes } from '#lib/routes.js';
import { account } from '#lib/state/account.svelte.js';

/**
 * "Můj pokrok", "Moje album", the parent view, the nest, the owl's world and
 * her friends' book (accounts plan, A12, A14, A18, A19, F6). Logged out: the
 * grade. The grade's English words (the album's stickers, "Něco nového", the
 * parent view's rows), one static file loaded once for every page below,
 * never an API request; the nest and the friends' book need none (the nest's
 * unlocks count stickers from the progress alone).
 */
export const load: LayoutLoad = async ({ parent, fetch, route }) => {
  const { grade } = await parent();
  if (!account.loggedIn) redirect(307, routes.gradeHome(grade));
  // The header (PageLayout) of "Můj pokrok"; the pages below set their own.
  const header = { title: 'Můj pokrok', titleEmoji: '⭐', back: routes.gradeHome(grade) };
  if (route.id === '/[grade=grade]/me/nest' || route.id === '/[grade=grade]/me/friends')
    return { ...header, categories: [] as Category[] };
  const categories: Category[] = gradeHasSubject(grade, 'english')
    ? await loadContent(fetch, gradeContent(grade, 'english', 'words'), validateCategories)
    : [];
  return { ...header, categories };
};
