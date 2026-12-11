export interface Word {
  /**
   * Identity of the word, the same in every grade and category where it appears
   * (D10). Lowercase letters, digits and hyphens, e.g. `pencil-case`; homonyms
   * get a suffix (`cold-adj`). Saved selections use it, audio file names too (from plan step 1.10).
   */
  id: string;
  en: string;
  cz: string;
  emoji: string;
  /** British IPA (the en-GB voice, the Shine Now wordlists); the Speech game matches homophones by it. */
  ipa: string;
  /**
   * What the voice says when it differs from the written text, per language:
   * `{ "cs": "pucle" }` for "puzzle". Optional; audio and Web Speech use it.
   */
  say?: { en?: string; cs?: string };
}

export interface Category {
  id: string;
  name: string;
  icon: string;
  words: Word[];
}

export interface CauldronIngredient {
  /** Lowercase letters and digits in hyphen-separated parts (URL_SAFE_ID_PATTERN). */
  id: string;
  name: string;
  emoji: string;
  color: string;
}
export interface CauldronRecipe {
  name: string;
  ings: string[];
}
export interface CauldronCustomer {
  name: string;
  emoji: string;
  templates: string[];
}
export interface CauldronData {
  ingredients: CauldronIngredient[];
  recipes: CauldronRecipe[];
  customers: CauldronCustomer[];
}

export interface TrainIncident {
  name: string;
  /** CSS background of the scene. */
  bg: string;
  thief: string;
  /** Sentences with a `{wagon}` placeholder. */
  templates: string[];
}

/** An English word the Speech game may hear, with its IPA (homophones sound the same). */
export interface DictionaryEntry {
  en: string;
  cz: string;
  emoji: string;
  ipa: string;
}

/** The word set of the custom selection: a URL segment, so no category may use it as id. */
export const CUSTOM_WORD_SET = 'custom' as const;
