import type { DictionaryEntry, Word } from '#lib/content/types.js';

/** Lowercase letters, digits and single spaces only, as speech recognition text is compared. */
export function normalizeSpoken(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** English text → IPA from the words and the dictionary (the dictionary wins on a clash). */
export function ipaLookup(
  words: readonly Word[],
  dictionary: readonly DictionaryEntry[],
): ReadonlyMap<string, string> {
  const map = new Map<string, string>();
  for (const w of words) map.set(normalizeSpoken(w.en), w.ipa);
  for (const entry of dictionary) map.set(normalizeSpoken(entry.en), entry.ipa);
  return map;
}

/**
 * True when the recognised text is the word, or a homophone of it (same IPA,
 * e.g. "I" for "eye").
 */
export function matchesSpoken(
  transcript: string,
  word: Word,
  lookup: ReadonlyMap<string, string>,
): boolean {
  const t = normalizeSpoken(transcript);
  if (t === normalizeSpoken(word.en)) return true;
  return word.ipa !== '' && lookup.get(t) === word.ipa;
}
