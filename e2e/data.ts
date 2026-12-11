import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export interface Word {
  id: string;
  en: string;
  cz: string;
  emoji: string;
  ipa?: string;
}

export interface Category {
  id: string;
  name: string;
  icon: string;
  words: Word[];
}

/** Today's grade-1 vocabulary, read from the file the app fetches. */
export const categories: Category[] = JSON.parse(
  readFileSync(
    fileURLToPath(new URL('../static/content/grade-1/english/words.json', import.meta.url)),
    'utf8',
  ),
);

export function category(id: string): Category {
  const found = categories.find((c) => c.id === id);
  if (!found) throw new Error(`No category ${id}`);
  return found;
}

/** The newest storage version (src/lib/state/migrations.ts); raise it with each migration step. */
export const STORAGE_VERSION = '2';

/** Storage entries for a custom selection in the current format (v2: word ids). */
export function customSelection(words: Word[]): Record<string, string> {
  return {
    'hrave-uceni:storage-version': STORAGE_VERSION,
    'hrave-uceni:custom-words': JSON.stringify(words.map((w) => w.id)),
  };
}

/** Storage entries as the app before word ids left them (v1: whole words, no version). */
export function legacySelection(words: Word[]): Record<string, string> {
  const withoutIds = words.map((w) => ({ en: w.en, cz: w.cz, emoji: w.emoji, ipa: w.ipa }));
  return { 'hrave-uceni:custom-words': JSON.stringify(withoutIds) };
}
