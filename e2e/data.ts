import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export interface Word {
  en: string;
  cz: string;
  emoji: string;
}

export interface Category {
  id: string;
  name: string;
  icon: string;
  words: Word[];
}

/** Today's grade-1 vocabulary, read from the file the app fetches. */
export const categories: Category[] = JSON.parse(
  readFileSync(fileURLToPath(new URL('../static/words.json', import.meta.url)), 'utf8'),
);

export function category(id: string): Category {
  const found = categories.find((c) => c.id === id);
  if (!found) throw new Error(`No category ${id}`);
  return found;
}

/** Storage entry for today's (v1) custom selection format: a list of whole words. */
export function customSelection(words: Word[]): Record<string, string> {
  return { 'hrave-uceni:custom-words': JSON.stringify(words) };
}
