import type { PageLoad } from './$types';
import { gradeWords } from '#lib/games/practice.js';
import { requireGarden } from '#lib/state/garden.js';

/**
 * The garden of the grade (accounts plan, F6b), the account's grade only:
 * everything shown is the wallet loaded at the app start (no request); the
 * grade's words (from the /me layout) say which English items can be asked.
 */
export const load: PageLoad = async ({ parent }) => {
  const { grade, categories } = await parent();
  requireGarden(grade);
  return { words: gradeWords(categories) };
};
