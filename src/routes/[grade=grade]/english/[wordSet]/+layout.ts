import { error, redirect } from '@sveltejs/kit';
import { CUSTOM_WORD_SET, routes } from '#lib/routes.js';
import { CUSTOM_SUBTITLE, gradeSelection, selectedWords } from '#lib/state/selection.js';
import type { LayoutLoad } from './$types';

/**
 * A word set's words for its menu, games and results: a category, or `custom`
 * (the last custom selection, read from storage, never written here). An
 * unknown category is a 404 (D6); a custom selection with nothing left to
 * play goes to the picker.
 */
export const load: LayoutLoad = async ({ params, parent }) => {
  const { categories } = await parent();
  if (params.wordSet === CUSTOM_WORD_SET) {
    // D4: the grade's own selection, looked up in the grade's words only.
    const words = selectedWords(gradeSelection(params.grade).value, categories);
    if (words.length === 0) redirect(307, routes.english.picker(params.grade));
    return {
      words,
      wordSetId: CUSTOM_WORD_SET,
      subtitle: CUSTOM_SUBTITLE,
      // Back from the custom menu changes the selection, as before D5.
      back: routes.english.picker(params.grade),
    };
  }
  const category = categories.find((c) => c.id === params.wordSet);
  if (!category) error(404, 'Tahle kategorie neexistuje.');
  return {
    words: category.words,
    wordSetId: category.id,
    subtitle: `${category.icon} ${category.name}`,
    back: routes.english.home(params.grade),
  };
};
