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

/** A grade's vocabulary, read from the file the app fetches. */
export function gradeCategories(grade: string): Category[] {
  return JSON.parse(
    readFileSync(
      fileURLToPath(
        new URL(`../static/content/grade-${grade}/english/words.json`, import.meta.url),
      ),
      'utf8',
    ),
  );
}

/** Grade 1's vocabulary. */
export const categories: Category[] = gradeCategories('1');

export function category(id: string, grade = '1'): Category {
  const found = (grade === '1' ? categories : gradeCategories(grade)).find((c) => c.id === id);
  if (!found) throw new Error(`No category ${id} in grade ${grade}`);
  return found;
}

/** The newest storage version (src/lib/state/migrations.ts); raise it with each migration step. */
export const STORAGE_VERSION = '3';

/** Storage entries for a grade's custom selection in the current format (v3: ids per grade). */
export function customSelection(words: Word[], grade = '1'): Record<string, string> {
  return {
    'hrave-uceni:storage-version': STORAGE_VERSION,
    [`hrave-uceni:grade-${grade}:custom-words`]: JSON.stringify(words.map((w) => w.id)),
  };
}

/** Storage entries as the app before word ids left them (v1: whole words, no version). */
export function legacySelection(words: Word[]): Record<string, string> {
  const withoutIds = words.map((w) => ({ en: w.en, cz: w.cz, emoji: w.emoji, ipa: w.ipa }));
  return { 'hrave-uceni:custom-words': JSON.stringify(withoutIds) };
}
