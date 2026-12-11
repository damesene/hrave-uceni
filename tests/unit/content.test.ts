/**
 * Checks the real content files in static/. Content files are found on disk,
 * never through app config, so a new file is validated as soon as it exists.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Category } from '#lib/data/words.js';
import type { CauldronData } from '#lib/data/cauldron.js';
import { soundsList } from '#lib/data/sounds.js';
import { soundAudioPath, wordAudioPath } from '#lib/speech/tts.js';

const ROOT = join(import.meta.dirname, '..', '..');
const STATIC = join(ROOT, 'static');
const URL_SAFE_ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const RESERVED_CATEGORY_IDS = new Set(['custom']);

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

      it('is a non-empty list of categories', () => {
        expect(Array.isArray(categories)).toBe(true);
        expect(categories.length).toBeGreaterThan(0);
      });

      it('has unique, URL-safe, non-reserved category ids', () => {
        const ids = categories.map((c) => c.id);
        expect(new Set(ids).size).toBe(ids.length);
        for (const id of ids) {
          expect(id).toMatch(URL_SAFE_ID);
          expect(RESERVED_CATEGORY_IDS.has(id), id).toBe(false);
        }
      });

      it('has a name, an icon and words in every category', () => {
        for (const c of categories) {
          expect(isNonEmptyString(c.name), c.id).toBe(true);
          expect(isNonEmptyString(c.icon), c.id).toBe(true);
          expect(c.words.length, c.id).toBeGreaterThan(0);
        }
      });

      it('has en, cz, emoji and ipa on every word', () => {
        for (const c of categories) {
          for (const w of c.words) {
            const label = `${c.id}: ${JSON.stringify(w)}`;
            expect(isNonEmptyString(w.en), label).toBe(true);
            expect(isNonEmptyString(w.cz), label).toBe(true);
            expect(isNonEmptyString(w.emoji), label).toBe(true);
            expect(isNonEmptyString(w.ipa), label).toBe(true);
          }
        }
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
  // Czech audio is keyed by the English word, so one English word must have one Czech text.
  it('maps each English word to a single Czech translation', () => {
    const czByEn = new Map<string, Set<string>>();
    for (const file of wordFiles) {
      for (const c of readJson<Category[]>(file)) {
        for (const w of c.words) {
          const key = w.en.toLowerCase();
          czByEn.set(key, (czByEn.get(key) ?? new Set()).add(w.cz));
        }
      }
    }
    const conflicts = [...czByEn]
      .filter(([, cz]) => cz.size > 1)
      .map(([en, cz]) => `${en}: ${[...cz].join(' / ')}`);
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

describe('cauldron content', () => {
  const data = readJson<CauldronData>(join(STATIC, 'cauldron.json'));

  it('has ingredients with unique ids, name, emoji and color', () => {
    const ids = data.ingredients.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const i of data.ingredients) {
      expect(i.id).toMatch(URL_SAFE_ID);
      expect(isNonEmptyString(i.name) && isNonEmptyString(i.emoji), i.id).toBe(true);
      expect(i.color, i.id).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  it('has recipes of 2 to 4 known, distinct ingredients', () => {
    const known = new Set(data.ingredients.map((i) => i.id));
    for (const r of data.recipes) {
      expect(isNonEmptyString(r.name)).toBe(true);
      expect(r.ings.length, r.name).toBeGreaterThanOrEqual(2);
      expect(r.ings.length, r.name).toBeLessThanOrEqual(4);
      expect(new Set(r.ings).size, r.name).toBe(r.ings.length);
      for (const id of r.ings) expect(known.has(id), `${r.name}: ${id}`).toBe(true);
    }
  });

  it('has recipes for every ingredient-count filter (2, 3, 4)', () => {
    for (const n of [2, 3, 4]) {
      expect(
        data.recipes.some((r) => r.ings.length === n),
        `${n} ingredients`,
      ).toBe(true);
    }
  });

  it('has customers whose templates contain the {potion} placeholder', () => {
    for (const c of data.customers) {
      expect(isNonEmptyString(c.name) && isNonEmptyString(c.emoji), c.name).toBe(true);
      expect(c.templates.length, c.name).toBeGreaterThan(0);
      for (const t of c.templates) expect(t, c.name).toContain('{potion}');
    }
  });
});

describe('train incidents', () => {
  interface Incident {
    name: string;
    bg: string;
    thief: string;
    templates: string[];
  }
  const incidents = readJson<Incident[]>(join(STATIC, 'train-incidents.json'));

  it('have a name, background, thief and templates with the {wagon} placeholder', () => {
    expect(incidents.length).toBeGreaterThan(0);
    for (const i of incidents) {
      expect(isNonEmptyString(i.name) && isNonEmptyString(i.bg) && isNonEmptyString(i.thief)).toBe(
        true,
      );
      expect(i.templates.length, i.name).toBeGreaterThan(0);
      for (const t of i.templates) expect(t, i.name).toContain('{wagon}');
    }
  });
});

describe('speech dictionary', () => {
  const dictionary = readJson<{ en: string; cz: string; ipa?: string }[]>(
    join(STATIC, 'dictionary.json'),
  );

  it('has en and cz on every entry', () => {
    expect(dictionary.length).toBeGreaterThan(0);
    for (const e of dictionary) {
      expect(isNonEmptyString(e.en) && isNonEmptyString(e.cz), JSON.stringify(e)).toBe(true);
    }
  });
});
