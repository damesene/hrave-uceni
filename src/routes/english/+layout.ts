import { loadContent } from '#lib/content/load.js';
import { CONTENT } from '#lib/content/paths.js';
import { validateCategories } from '#lib/content/validate.js';
import { routes } from '#lib/routes.js';
import type { LayoutLoad } from './$types';

/**
 * The English words, loaded and checked once for every English page, and the
 * header of the category grid (pages below override `back` and `subtitle`).
 */
export const load: LayoutLoad = async ({ fetch }) => ({
  categories: await loadContent(fetch, CONTENT.englishWords(1), validateCategories),
  back: routes.home(),
  subtitle: '',
});
