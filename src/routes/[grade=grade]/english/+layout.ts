import { loadContent } from '#lib/content/load.js';
import { validateCategories } from '#lib/content/validate.js';
import { gradeContent } from '#lib/curriculum/index.js';
import { requireSubject } from '#lib/grade-guard.js';
import { routes } from '#lib/routes.js';
import type { LayoutLoad } from './$types';

/**
 * The English words, loaded and checked once for every English page, and the
 * header of the category grid (pages below override `back` and `subtitle`);
 * the motif behind the menus is written from these words.
 */
export const load: LayoutLoad = async ({ params, fetch }) => {
  requireSubject(params.grade, 'english');
  const categories = await loadContent(
    fetch,
    gradeContent(params.grade, 'english', 'words'),
    validateCategories,
  );
  return {
    categories,
    // Every word of the grade's lessons, for the menus' motif (SubjectShell).
    motifWords: categories.flatMap((c) => c.words.map((w) => w.en)),
    back: routes.gradeHome(params.grade),
    subtitle: '',
  };
};
