import { loadContent } from '#lib/content/load.js';
import { validateCategories } from '#lib/content/validate.js';
import { gradeContent } from '#lib/curriculum/index.js';
import { requireSubject } from '#lib/grade-guard.js';
import { routes } from '#lib/routes.js';
import type { LayoutLoad } from './$types';

/**
 * The English words, loaded and checked once for every English page, and the
 * header of the category grid (pages below override `back` and `subtitle`).
 */
export const load: LayoutLoad = async ({ params, fetch }) => {
  requireSubject(params.grade, 'english');
  return {
    categories: await loadContent(
      fetch,
      gradeContent(params.grade, 'english', 'words'),
      validateCategories,
    ),
    back: routes.gradeHome(params.grade),
    subtitle: '',
  };
};
