import { writable } from 'svelte/store';
import type { Category, Word } from '$lib/data/words';
import type { Language } from '$lib/speech/tts';

/** Base URL path for the english app. */
export const APP_BASE = '/english';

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

/** Primary language setting — persisted in localStorage. */
function createPrimaryLanguage() {
  const STORAGE_KEY = 'hrave-uceni:primary-language';
  let initial: Language = 'cs';
  if (typeof localStorage !== 'undefined') {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === 'en' || stored === 'cs') initial = stored;
  }
  const store = writable<Language>(initial);
  store.subscribe(lang => {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, lang);
    }
  });
  return store;
}

export const primaryLanguage = createPrimaryLanguage();

/** Find a category by ID from the loaded list. */
export function findCategory(id: string, cats: Category[]): Category | undefined {
  return cats.find(c => c.id === id);
}

/** Build a URL path within the english app. */
export function appUrl(...segments: string[]): string {
  return APP_BASE + (segments.length ? '/' + segments.join('/') : '');
}
