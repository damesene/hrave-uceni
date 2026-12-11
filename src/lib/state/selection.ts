import type { Category, Word } from '#lib/content/types.js';
import { persisted } from './persisted.svelte.js';
import { KEY_PREFIX } from './storage.js';

/** Storage key of the custom word selection: a JSON list of word ids (since v2). */
export const SELECTION_KEY = `${KEY_PREFIX}custom-words`;

/** Keeps the strings of a list, once each, in order. */
export function uniqueIds(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  return [...new Set(value.filter((v): v is string => typeof v === 'string' && v !== ''))];
}

/** The custom selection: word ids, in the order they were picked. */
export const selection = persisted<string[]>(SELECTION_KEY, {
  parse: (raw) => uniqueIds(JSON.parse(raw)),
  default: [],
});

/**
 * The selected words, looked up in the loaded categories. A word present in
 * several categories appears once; ids that no longer exist are skipped.
 */
export function selectedWords(ids: readonly string[], categories: readonly Category[]): Word[] {
  const byId = new Map<string, Word>();
  for (const c of categories) for (const w of c.words) if (!byId.has(w.id)) byId.set(w.id, w);
  return ids.map((id) => byId.get(id)).filter((w): w is Word => w !== undefined);
}

/** Header subtitle of the custom selection's pages. */
export const CUSTOM_SUBTITLE = '✨ Vlastní výběr';
