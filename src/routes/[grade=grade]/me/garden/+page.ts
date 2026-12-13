import type { PageLoad } from './$types';
import { loadContent } from '#lib/content/load.js';
import type { Category } from '#lib/content/types.js';
import { validateCategories } from '#lib/content/validate.js';
import { GRADE_IDS, gradeContent, gradeHasSubject } from '#lib/curriculum/index.js';
import { areaOfGrade } from '#lib/garden/seeds.js';
import { gradeWords } from '#lib/games/practice.js';
import { requireGarden } from '#lib/state/garden.js';
import { routes } from '#lib/routes.js';

/**
 * The owl's world (owner, "the owl's world"): the garden, the feeding places
 * and the nest tree, logged in: everything
 * shown is the wallet loaded at the app start (no request). The grade's
 * words (from the /me layout) say which English items can be asked; every
 * other grade with an area gets its words too (static files), as its album
 * opens its area and columns.
 */
export const load: PageLoad = async ({ parent, fetch }) => {
  const { grade, categories } = await parent();
  requireGarden(grade);
  const byGrade: Partial<Record<string, Category[]>> = { [grade]: categories };
  for (const other of GRADE_IDS)
    if (other !== grade && areaOfGrade(other) && gradeHasSubject(other, 'english'))
      byGrade[other] = await loadContent(
        fetch,
        gradeContent(other, 'english', 'words'),
        validateCategories,
      );
  return {
    words: gradeWords(categories),
    byGrade,
    title: 'U sovy',
    titleEmoji: '🌳',
    back: routes.me(grade),
    balance: true,
    wide: true,
  };
};
