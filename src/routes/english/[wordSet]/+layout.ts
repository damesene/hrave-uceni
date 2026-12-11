import { error, redirect } from '@sveltejs/kit';
import { GRADE, CUSTOM_WORD_SET, routes } from '#lib/routes.js';
import { CUSTOM_SUBTITLE, selectedWords, selection } from '#lib/state/selection.js';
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
    const words = selectedWords(selection.value, categories);
    if (words.length === 0) redirect(307, routes.english.picker(GRADE));
    return {
      words,
      wordSetId: CUSTOM_WORD_SET,
      subtitle: CUSTOM_SUBTITLE,
      // Back from the custom menu changes the selection, as before D5.
      back: routes.english.picker(GRADE),
    };
  }
  const category = categories.find((c) => c.id === params.wordSet);
  if (!category) error(404, 'Tahle kategorie neexistuje.');
  return {
    words: category.words,
    wordSetId: category.id,
    subtitle: `${category.icon} ${category.name}`,
    back: routes.english.home(GRADE),
  };
};
