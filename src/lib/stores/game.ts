import { writable } from 'svelte/store';
import type { Category, Word } from '$lib/data/words';

/** Base URL path for the anglictina app. */
export const APP_BASE = '/anglictina';

/** Loaded categories — populated once in root layout. */
export const categories = writable<Category[]>([]);

/** Custom word selection — persisted in localStorage. */
function createCustomWords() {
  const STORAGE_KEY = 'hrave-uceni:custom-words';

  let initial: Word[] = [];
  if (typeof localStorage !== 'undefined') {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) initial = JSON.parse(stored);
    } catch { /* ignore */ }
  }

  const store = writable<Word[]>(initial);

  store.subscribe(words => {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(words));
    }
  });

  return store;
}

export const customWords = createCustomWords();

/** Find a category by ID from the loaded list. */
export function findCategory(id: string, cats: Category[]): Category | undefined {
  return cats.find(c => c.id === id);
}

/** Build a URL path within the anglictina app. */
export function appUrl(...segments: string[]): string {
  return APP_BASE + (segments.length ? '/' + segments.join('/') : '');
}
