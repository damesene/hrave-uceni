import { describe, expect, it } from 'vitest';
import type { Word } from '#lib/content/types.js';
import { soundAudioPath, wordAudioPath } from './keys.js';

const word = (id: string, en: string, cz: string): Word => ({ id, en, cz, emoji: '🔤', ipa: 'x' });

describe('audio keys', () => {
  it('names word audio by id, never by the English text', () => {
    // The id differs from the English text, so a key built from `en` fails here.
    expect(wordAudioPath(word('cold-adj', 'cold', 'studený'), 'en')).toBe(
      '/audio/words/cold-adj_en.mp3',
    );
    expect(wordAudioPath(word('cold-adj', 'cold', 'studený'), 'cs')).toBe(
      '/audio/words/cold-adj_cs.mp3',
    );
    expect(wordAudioPath(word('pencil-case', 'Pencil Case', 'penál'), 'en')).toBe(
      '/audio/words/pencil-case_en.mp3',
    );
  });

  it('names system sounds by id with hyphens and their language', () => {
    expect(soundAudioPath({ id: 'well_done_now', language: 'cs' })).toBe(
      '/audio/system/well-done-now_cs.mp3',
    );
  });
});
