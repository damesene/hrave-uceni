import type { Category, Word } from '#lib/content/types.js';
import type { GradeId } from '#lib/curriculum/grades.js';
import { persisted, type Persisted } from './persisted.svelte.js';
import { appStorage, gradeKeyPrefix, type KeyValueStorage } from './storage.js';

/** Storage key of a grade's custom word selection (D4): a JSON list of word ids. */
export const selectionKey = (grade: GradeId): string => `${gradeKeyPrefix(grade)}custom-words`;

/** Keeps the strings of a list, once each, in order. */
export function uniqueIds(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  return [...new Set(value.filter((v): v is string => typeof v === 'string' && v !== ''))];
}

// A plain cache, not state: each entry is reactive itself.
const selections = new Map<GradeId, Persisted<string[]>>();

/** A grade's custom selection: word ids of that grade's words, in the order picked. */
export function gradeSelection(
  grade: GradeId,
  storage: KeyValueStorage = appStorage,
): Persisted<string[]> {
  let selection = storage === appStorage ? selections.get(grade) : undefined;
  if (!selection) {
    selection = persisted<string[]>(selectionKey(grade), {
      parse: (raw) => uniqueIds(JSON.parse(raw)),
      default: [],
      storage,
    });
    if (storage === appStorage) selections.set(grade, selection);
  }
  return selection;
}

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
