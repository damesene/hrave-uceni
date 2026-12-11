import { writable } from 'svelte/store';
import type { Category, Word } from '#lib/data/words.js';
import type { Language } from '#lib/speech/tts.js';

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
    } catch {
      /* ignore */
    }
  }

  const store = writable<Word[]>(initial);

  store.subscribe((words) => {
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
  store.subscribe((lang) => {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, lang);
    }
  });
  return store;
}

export const primaryLanguage = createPrimaryLanguage();

function createPersistedNumber(key: string, defaultValue: number) {
  let initial = defaultValue;
  if (typeof localStorage !== 'undefined') {
    const stored = localStorage.getItem(key);
    if (stored !== null) {
      const n = Number(stored);
      if (!isNaN(n)) initial = n;
    }
  }
  const store = writable<number>(initial);
  store.subscribe((v) => {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, String(v));
  });
  return store;
}

export const ENGLISH_GAME_LIMITS = { min: 3, max: 20, default: 10 };
export const ENGLISH_PEXESO_LIMITS = { min: 3, max: 12, default: 6 };
export const ENGLISH_CHAIN_LIMITS = { min: 2, max: 6, default: 3 };

/** Max words for Quiz, True/False, Speech — shared setting. */
export const englishMaxGame = createPersistedNumber(
  'hrave-uceni:en:max-game',
  ENGLISH_GAME_LIMITS.default,
);
/** Max pairs for Pexeso. */
export const englishMaxPexeso = createPersistedNumber(
  'hrave-uceni:en:max-pexeso',
  ENGLISH_PEXESO_LIMITS.default,
);
/** Max cards for Memory Chain. */
export const englishMaxChain = createPersistedNumber(
  'hrave-uceni:en:max-chain',
  ENGLISH_CHAIN_LIMITS.default,
);

/** Find a category by ID from the loaded list. */
export function findCategory(id: string, cats: Category[]): Category | undefined {
  return cats.find((c) => c.id === id);
}

/** Build a URL path within the english app. */
export function appUrl(...segments: string[]): string {
  return APP_BASE + (segments.length ? '/' + segments.join('/') : '');
}
