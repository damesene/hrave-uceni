import { writable } from 'svelte/store';
import { appStorage } from '#lib/state/storage.js';
import type { Language } from '#lib/speech/tts.js';

/** Primary language setting — persisted in localStorage. */
function createPrimaryLanguage() {
  const STORAGE_KEY = 'hrave-uceni:primary-language';
  let initial: Language = 'cs';
  const stored = appStorage.get(STORAGE_KEY);
  if (stored === 'en' || stored === 'cs') initial = stored;
  const store = writable<Language>(initial);
  store.subscribe((lang) => {
    appStorage.set(STORAGE_KEY, lang);
  });
  return store;
}

export const primaryLanguage = createPrimaryLanguage();
