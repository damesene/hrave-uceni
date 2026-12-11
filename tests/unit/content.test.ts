/**
 * Checks the real content files in static/. Content files are found on disk,
 * never through app config, so a new file is validated as soon as it exists.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Category } from '#lib/content/types.js';
import {
  validateCategories,
  validateCauldron,
  validateDictionary,
  validateTrainIncidents,
} from '#lib/content/validate.js';
import type { CauldronData } from '#lib/content/types.js';
import { soundsList } from '#lib/data/sounds.js';
import { soundAudioPath, wordAudioPath, spokenText } from '#lib/audio/keys.js';

const ROOT = join(import.meta.dirname, '..', '..');
const STATIC = join(ROOT, 'static');

function findFiles(dir: string, name: string): string[] {
  return readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .filter((path) => path.split(/[\\/]/).at(-1) === name)
    .map((path) => join(dir, path));
}

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, 'utf8')) as T;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function staticFile(urlPath: string): string {
  return join(STATIC, urlPath);
}

const wordFiles = findFiles(STATIC, 'words.json');

describe('vocabulary files', () => {
  it('exist', () => {
    expect(wordFiles.length).toBeGreaterThan(0);
  });

  for (const file of wordFiles) {
    describe(relative(ROOT, file), () => {
      const categories = readJson<Category[]>(file);

      it('passes the app validator', () => {
        expect(() => validateCategories(categories)).not.toThrow();
      });

      it('repeats no English word within a category', () => {
        for (const c of categories) {
          const en = c.words.map((w) => w.en.toLowerCase());
          expect(new Set(en).size, c.id).toBe(en.length);
        }
      });

      it('has both audio files for every word', () => {
        const missing = categories
          .flatMap((c) => c.words)
          .flatMap((w) => [wordAudioPath(w, 'en'), wordAudioPath(w, 'cs')])
          .filter((path) => !existsSync(staticFile(path)));
        expect(missing).toEqual([]);
      });
    });
  }
});

describe('vocabulary across all files', () => {
  const allWords = wordFiles.flatMap((file) =>
    readJson<Category[]>(file).flatMap((c) =>
      c.words.map((w) => ({ ...w, where: `${relative(ROOT, file)} ${c.id}` })),
    ),
  );

  // A word is the same word wherever it appears (D10): selections and audio rely on it.
  it('gives one id the same English and Czech text (and say) everywhere', () => {
    const textById = new Map<string, Set<string>>();
    for (const w of allWords) {
      textById.set(
        w.id,
        (textById.get(w.id) ?? new Set()).add(
          `${w.en} | ${w.cz} | ${spokenText(w, 'en')} | ${spokenText(w, 'cs')}`,
        ),
      );
    }
    const conflicts = [...textById]
      .filter(([, t]) => t.size > 1)
      .map(([id, t]) => `${id}: ${[...t].join(' / ')}`);
    expect(conflicts).toEqual([]);
  });

  it('gives the same English and Czech text the same id everywhere', () => {
    const idsByText = new Map<string, Set<string>>();
    for (const w of allWords) {
      const text = `${w.en.toLowerCase()} | ${w.cz.toLowerCase()}`;
      idsByText.set(text, (idsByText.get(text) ?? new Set()).add(w.id));
    }
    const conflicts = [...idsByText]
      .filter(([, ids]) => ids.size > 1)
      .map(([t, ids]) => `${t}: ${[...ids].join(', ')}`);
    expect(conflicts).toEqual([]);
  });
});

describe('system sounds', () => {
  it('have unique ids, text and a language', () => {
    const ids = soundsList.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const s of soundsList) {
      expect(isNonEmptyString(s.text), s.id).toBe(true);
      expect(['cs', 'en']).toContain(s.language);
    }
  });

  it('have an audio file each', () => {
    const missing = soundsList.map(soundAudioPath).filter((path) => !existsSync(staticFile(path)));
    expect(missing).toEqual([]);
  });
});

// scripts/generate-audio.py records what each file says; a changed text needs new audio.
describe('audio manifest', () => {
  const manifest = readJson<Record<string, string>>(join(STATIC, 'audio', 'manifest.json'));
  const entry = (path: string) => path.replace(/^\/audio\//, '');

  it('records the current text of every word and system sound', () => {
    const expected: Record<string, string> = {};
    for (const file of wordFiles) {
      for (const w of readJson<Category[]>(file).flatMap((c) => c.words)) {
        expected[entry(wordAudioPath(w, 'en'))] = spokenText(w, 'en');
        expected[entry(wordAudioPath(w, 'cs'))] = spokenText(w, 'cs');
      }
    }
    for (const s of soundsList) expected[entry(soundAudioPath(s))] = s.text;
    // Same keys both ways: the script's key rule equals keys.ts, nothing stale is kept.
    expect(Object.keys(manifest).sort()).toEqual(Object.keys(expected).sort());
    const stale = Object.entries(expected)
      .filter(([key, text]) => manifest[key] !== text)
      .map(
        ([key, text]) =>
          `${key}: says ${JSON.stringify(manifest[key])}, should say ${JSON.stringify(text)}`,
      );
    expect(stale, 'run python scripts/generate-audio.py').toEqual([]);
  });

  it('has an entry for every audio file (the script deletes the others)', () => {
    const audio = join(STATIC, 'audio');
    const files = readdirSync(audio, { recursive: true, encoding: 'utf8' })
      .filter((path) => path.endsWith('.mp3'))
      .map((path) => path.split(/[\\/]/).join('/'));
    expect(files.filter((file) => !(file in manifest))).toEqual([]);
  });
});

describe('cauldron content', () => {
  const data = readJson<CauldronData>(join(STATIC, 'content', 'shared', 'cauldron.json'));

  it('passes the app validator', () => {
    expect(() => validateCauldron(data)).not.toThrow();
  });
});

describe('train incidents', () => {
  interface Incident {
    name: string;
    bg: string;
    thief: string;
    templates: string[];
  }
  const incidents = readJson<Incident[]>(join(STATIC, 'content', 'shared', 'train-incidents.json'));

  it('pass the app validator', () => {
    expect(() => validateTrainIncidents(incidents)).not.toThrow();
  });
});

/**
 * One IPA convention everywhere: British (the en-GB voice, the Shine Now wordlists).
 * The Speech game matches homophones by comparing IPA, so the dictionary and every
 * grade must transcribe alike.
 */
function americanMarks(ipa: string): string[] {
  const marks: string[] = [];
  if (ipa.includes('oʊ')) marks.push('oʊ (British: əʊ)');
  if (ipa.includes('ɛ')) marks.push('ɛ (British: e, eə)');
  if (/[ɝɚ]/.test(ipa)) marks.push('r-coloured vowel');
  if (/ɑ(?!ː)/.test(ipa)) marks.push('short ɑ (British: ɒ, ɑː)');
  // Non-rhotic: r only before a vowel (stress marks and syllable dots may sit between).
  if (/[aeiouæɑɒɔəɜɪʊʌː][rɹ](?![ˈˌ.]?[aeiouæɑɒɔəɛɜɪʊʌ])/.test(ipa)) marks.push('r after a vowel');
  return marks;
}

describe('IPA', () => {
  const dictionaryFile = join(STATIC, 'content', 'shared', 'dictionary.json');
  const entries = [
    ...wordFiles.flatMap((file) =>
      readJson<Category[]>(file).flatMap((c) =>
        c.words.map((w) => ({ en: w.en, ipa: w.ipa, where: `${relative(ROOT, file)} ${c.id}` })),
      ),
    ),
    ...readJson<{ en: string; ipa: string }[]>(dictionaryFile).map((e) => ({
      ...e,
      where: 'dictionary.json',
    })),
  ];

  it('uses the British convention', () => {
    const wrong = entries
      .map((e) => ({ ...e, marks: americanMarks(e.ipa) }))
      .filter((e) => e.marks.length > 0)
      .map((e) => `${e.where}: ${e.en} /${e.ipa}/ ${e.marks.join(', ')}`);
    expect(wrong).toEqual([]);
  });

  it('gives the same English word the same IPA in the dictionary and every grade', () => {
    const ipaByEn = new Map<string, Set<string>>();
    for (const e of entries) {
      const key = e.en.toLowerCase();
      ipaByEn.set(key, (ipaByEn.get(key) ?? new Set()).add(e.ipa));
    }
    const conflicts = [...ipaByEn]
      .filter(([, ipa]) => ipa.size > 1)
      .map(([en, ipa]) => `${en}: ${[...ipa].join(' / ')}`);
    expect(conflicts).toEqual([]);
  });
});

describe('speech dictionary', () => {
  const dictionary = readJson<{ en: string; cz: string; ipa?: string }[]>(
    join(STATIC, 'content', 'shared', 'dictionary.json'),
  );

  it('passes the app validator', () => {
    expect(() => validateDictionary(dictionary)).not.toThrow();
  });
});
