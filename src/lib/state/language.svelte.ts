import type { Language } from '#lib/speech/tts.js';
import { persisted } from './persisted.svelte.js';
import { KEY_PREFIX } from './storage.js';

/**
 * The card language (global, not per grade): 'cs' shows Czech first and asks
 * for English, 'en' the other way round. Read and set `.value`.
 */
export const primaryLanguage = persisted<Language>(`${KEY_PREFIX}primary-language`, {
  parse: (raw) => (raw === 'cs' || raw === 'en' ? raw : undefined),
  default: 'cs',
});
