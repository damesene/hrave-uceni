import { gradeWords } from '#lib/games/practice.js';
import { requireWatering } from '#lib/state/garden.js';
import type { PageLoad } from './$types';
import { routes } from '#lib/routes.js';

/**
 * The garden's watering round ("💧 Zalít", "Garden v2"): one round of
 * `WATERING_SIZE` questions across the grade's subjects, each in its
 * subject's game. Logged out the grade; nothing played yet, the garden. The
 * grade's words (from the /me layout) are the Quiz's answers.
 */
export const load: PageLoad = async ({ parent }) => {
  const { grade, categories } = await parent();
  const words = gradeWords(categories);
  requireWatering(grade, words);
  return {
    play: true,
    words,
    title: 'Zahrádka',
    titleEmoji: '🌻',
    subtitle: '💧 Zalévání',
    back: routes.garden(grade),
    balance: true,
  };
};
