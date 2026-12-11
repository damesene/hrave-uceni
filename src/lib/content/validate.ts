import { CUSTOM_WORD_SET } from './types.js';
import type { CauldronData, Category, DictionaryEntry, TrainIncident } from './types.js';

export const URL_SAFE_ID_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const WORD_ID_PATTERN = URL_SAFE_ID_PATTERN;
/** Category ids are URL segments; `custom` is taken by the custom selection. */
export const CATEGORY_ID_PATTERN = URL_SAFE_ID_PATTERN;
export const RESERVED_CATEGORY_IDS: ReadonlySet<string> = new Set([CUSTOM_WORD_SET]);

function isText(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '';
}

/** Checks the shape of words.json; throws with the first problem found. */
export function validateCategories(data: unknown): Category[] {
  if (!Array.isArray(data) || data.length === 0) throw new Error('words.json: expected categories');
  const categoryIds = new Set<string>();
  for (const [ci, c] of data.entries()) {
    const where = `words.json category ${ci}`;
    if (typeof c !== 'object' || c === null) throw new Error(`${where}: not an object`);
    const { id, name, icon, words } = c as Record<string, unknown>;
    if (!isText(id) || !CATEGORY_ID_PATTERN.test(id) || RESERVED_CATEGORY_IDS.has(id)) {
      throw new Error(`${where}: invalid id ${JSON.stringify(id)}`);
    }
    if (categoryIds.has(id)) throw new Error(`${where}: category ${id} twice`);
    categoryIds.add(id);
    for (const [field, value] of Object.entries({ name, icon })) {
      if (!isText(value)) throw new Error(`${where} (${id}): missing ${field}`);
    }
    if (!Array.isArray(words) || words.length === 0) throw new Error(`${where} (${id}): no words`);
    const seen = new Set<string>();
    for (const [wi, w] of words.entries()) {
      const { id: wordId, en, cz, emoji, ipa } = (w ?? {}) as Record<string, unknown>;
      if (!isText(wordId) || !WORD_ID_PATTERN.test(wordId)) {
        throw new Error(`${where} (${id}) word ${wi}: invalid id ${JSON.stringify(wordId)}`);
      }
      for (const [field, value] of Object.entries({ en, cz, emoji, ipa })) {
        if (!isText(value)) throw new Error(`${where} (${id}) word ${wordId}: missing ${field}`);
      }
      if (seen.has(wordId)) throw new Error(`${where} (${id}): word ${wordId} twice`);
      seen.add(wordId);
    }
  }
  return data as Category[];
}

function fail(where: string, problem: string): never {
  throw new Error(`${where}: ${problem}`);
}

function list(data: unknown, where: string): unknown[] {
  if (!Array.isArray(data) || data.length === 0) fail(where, 'expected a non-empty list');
  return data;
}

function record(value: unknown, where: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    fail(where, 'not an object');
  return value as Record<string, unknown>;
}

function texts(value: unknown, where: string, placeholder?: string): string[] {
  const items = list(value, where);
  for (const t of items) {
    if (!isText(t)) fail(where, 'expected text');
    if (placeholder && !t.includes(placeholder))
      fail(where, `${JSON.stringify(t)} lacks ${placeholder}`);
  }
  return items as string[];
}

/** Checks cauldron.json: ingredients, recipes of 2 to 4 known distinct ingredients, customers. */
export function validateCauldron(data: unknown): CauldronData {
  const root = record(data, 'cauldron.json');
  const known = new Set<string>();
  for (const [i, raw] of list(root.ingredients, 'cauldron.json ingredients').entries()) {
    const where = `cauldron.json ingredient ${i}`;
    const ing = record(raw, where);
    if (!isText(ing.id) || !URL_SAFE_ID_PATTERN.test(ing.id)) fail(where, 'invalid id');
    if (known.has(ing.id)) fail(where, `${ing.id} twice`);
    known.add(ing.id);
    if (!isText(ing.name) || !isText(ing.emoji)) fail(where, 'missing name or emoji');
    if (typeof ing.color !== 'string' || !/^#[0-9a-f]{6}$/i.test(ing.color)) fail(where, 'color');
  }
  const counts = new Set<number>();
  for (const [i, raw] of list(root.recipes, 'cauldron.json recipes').entries()) {
    const where = `cauldron.json recipe ${i}`;
    const recipe = record(raw, where);
    if (!isText(recipe.name)) fail(where, 'missing name');
    const ings = texts(recipe.ings, `${where} ings`);
    if (ings.length < 2 || ings.length > 4) fail(where, 'needs 2 to 4 ingredients');
    if (new Set(ings).size !== ings.length) fail(where, 'an ingredient twice');
    for (const id of ings) if (!known.has(id)) fail(where, `unknown ingredient ${id}`);
    counts.add(ings.length);
  }
  // Every ingredient-count filter of the settings (2, 3, 4) must find recipes.
  for (const n of [2, 3, 4]) if (!counts.has(n)) fail('cauldron.json recipes', `none with ${n}`);
  for (const [i, raw] of list(root.customers, 'cauldron.json customers').entries()) {
    const where = `cauldron.json customer ${i}`;
    const customer = record(raw, where);
    if (!isText(customer.name) || !isText(customer.emoji)) fail(where, 'missing name or emoji');
    texts(customer.templates, `${where} templates`, '{potion}');
  }
  return data as CauldronData;
}

/** Checks train-incidents.json. */
export function validateTrainIncidents(data: unknown): TrainIncident[] {
  for (const [i, raw] of list(data, 'train-incidents.json').entries()) {
    const where = `train-incidents.json incident ${i}`;
    const incident = record(raw, where);
    for (const field of ['name', 'bg', 'thief'] as const) {
      if (!isText(incident[field])) fail(where, `missing ${field}`);
    }
    texts(incident.templates, `${where} templates`, '{wagon}');
  }
  return data as TrainIncident[];
}

/** Checks dictionary.json: every entry has en, cz, emoji and ipa. */
export function validateDictionary(data: unknown): DictionaryEntry[] {
  for (const [i, raw] of list(data, 'dictionary.json').entries()) {
    const where = `dictionary.json entry ${i}`;
    const entry = record(raw, where);
    for (const field of ['en', 'cz', 'emoji', 'ipa'] as const) {
      if (!isText(entry[field])) fail(where, `missing ${field}`);
    }
  }
  return data as DictionaryEntry[];
}
