/**
 * Audio file names. The same rules are in scripts/generate-audio.py, which
 * writes the files; tests/unit/content.test.ts checks every file exists.
 */
import type { Word } from '#lib/content/types.js';
import type { Language, Sound } from '#lib/speech/tts.js';

/** A word's audio key is its id (D10): homonyms such as `cold-adj` get their own files. */
export const wordAudioKey = (word: Pick<Word, 'id'>): string => word.id;

/** A system sound's audio key: its id with hyphens (`well_done` → `well-done`). */
export const soundAudioKey = (sound: Pick<Sound, 'id'>): string => sound.id.replace(/_/g, '-');

/** What a word's audio says: its `say` text if it has one, else the written text. */
export const spokenText = (word: Pick<Word, 'en' | 'cz' | 'say'>, lang: Language): string =>
  word.say?.[lang] ?? (lang === 'en' ? word.en : word.cz);

/** /audio/words/{id}_{lang}.mp3 */
export const wordAudioPath = (word: Pick<Word, 'id'>, lang: Language): string =>
  `/audio/words/${wordAudioKey(word)}_${lang}.mp3`;

/** /audio/system/{key}_{lang}.mp3 */
export const soundAudioPath = (sound: Pick<Sound, 'id' | 'language'>): string =>
  `/audio/system/${soundAudioKey(sound)}_${sound.language}.mp3`;
