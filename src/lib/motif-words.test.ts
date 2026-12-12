import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  layoutWords,
  MAX_WORD_TILE,
  MAX_WORDS,
  MIN_WORD_TILE,
  seededRandom,
  seededSubset,
  textWidth,
  tileCopies,
  WORD_DENSITY,
  WORD_GAP,
  wordMotifSvg,
  wordsTouch,
  wordTile,
} from './motif-words.js';

const content = join(import.meta.dirname, '..', '..', 'static', 'content');
const grades = readdirSync(content).filter((d) => d.startsWith('grade-'));
const wordsOf = (grade: string) =>
  (
    JSON.parse(readFileSync(join(content, grade, 'english', 'words.json'), 'utf8')) as {
      words: { en: string }[];
    }[]
  ).flatMap((c) => c.words.map((w) => w.en));

describe('the English word motif', () => {
  it('a seed gives the same numbers every time, another seed others', () => {
    const a = seededRandom('1');
    const b = seededRandom('1');
    const c = seededRandom('2');
    const first = [a(), a(), a()];
    expect([b(), b(), b()]).toEqual(first);
    expect([c(), c(), c()]).not.toEqual(first);
    for (const n of first) expect(n >= 0 && n < 1).toBe(true);
  });

  it('measures words like Baloo 2 (a long one wider than a short one)', () => {
    expect(textWidth('pencil case', 20)).toBeGreaterThan(textWidth('cat', 20) * 3);
    expect(textWidth('cat', 20)).toBeCloseTo((0.486 + 0.533 + 0.391) * 20, 5);
  });

  for (const grade of grades) {
    describe(grade, () => {
      const words = wordsOf(grade);
      const unique = [...new Set(words)];
      const motif = layoutWords(words, grade.replace('grade-', ''));

      it('has every word of the grade once, and nothing else', () => {
        expect(motif.words.map((w) => w.text).sort()).toEqual(unique.sort());
      });

      it('is no denser than the old motif, on a large tile', () => {
        expect(motif.tile).toBeGreaterThanOrEqual(MIN_WORD_TILE);
        // At 1280 px the left and right gutters show different words.
        expect(1280 % motif.tile).not.toBe(0);
        expect(motif.tile).toBeGreaterThanOrEqual(wordTile(unique.length));
        expect(unique.length / motif.tile ** 2).toBeLessThanOrEqual(WORD_DENSITY);
      });

      it('no two words overlap, also across the tile edges, with room around each', () => {
        for (let i = 0; i < motif.words.length; i++) {
          for (let j = i + 1; j < motif.words.length; j++) {
            const [a, b] = [motif.words[i], motif.words[j]];
            expect(wordsTouch(a, b, motif.tile, WORD_GAP - 1), `${a.text} / ${b.text}`).toBe(false);
          }
        }
      });

      it('every word fits and is turned a little, never straight', () => {
        for (const w of motif.words) {
          expect(w.w, w.text).toBeLessThan(motif.tile / 3);
          expect(Math.abs(w.rotate), w.text).toBeGreaterThanOrEqual(4);
          expect(Math.abs(w.rotate), w.text).toBeLessThanOrEqual(16);
          expect(w.x >= 0 && w.x <= motif.tile && w.y >= 0 && w.y <= motif.tile).toBe(true);
        }
      });

      it('is the same on every visit, whatever the content order', () => {
        expect(layoutWords([...words].reverse(), grade.replace('grade-', ''))).toEqual(motif);
      });

      it('joins without a seam: a word crossing an edge is drawn on both sides', () => {
        const copies = tileCopies(motif);
        for (const w of motif.words) {
          const across =
            (w.x - w.w / 2 < 0 || w.x + w.w / 2 > motif.tile ? 2 : 1) *
            (w.y - w.h / 2 < 0 || w.y + w.h / 2 > motif.tile ? 2 : 1);
          expect(copies.filter((c) => c.text === w.text).length, w.text).toBe(across);
        }
        expect(wordMotifSvg(motif).match(/<text /g)!.length).toBe(copies.length);
      });
    });
  }

  it('the grades differ', () => {
    const [a, b] = grades.map((g) => layoutWords(wordsOf(g), g.replace('grade-', '')));
    expect(a.words.map((w) => w.text).sort()).not.toEqual(b.words.map((w) => w.text).sort());
  });

  it('past the largest tile: a seeded choice of the words, the same on every visit', () => {
    const many = Array.from({ length: MAX_WORDS + 60 }, (_, i) => `word${i}`);
    const motif = layoutWords(many, '9');
    expect(motif.tile).toBe(MAX_WORD_TILE);
    expect(motif.words.length).toBeLessThanOrEqual(MAX_WORDS);
    expect(motif.words.length).toBeGreaterThan(MAX_WORDS * 0.9);
    expect(layoutWords([...many].reverse(), '9')).toEqual(motif);
    for (const w of motif.words) expect(many).toContain(w.text);
    const subset = seededSubset(many, 10, 's');
    expect(subset).toHaveLength(10);
    expect(seededSubset(many, 10, 's')).toEqual(subset);
    expect(seededSubset(many, 10, 't')).not.toEqual(subset);
    expect(seededSubset(['a', 'b'], 10, 's')).toEqual(['a', 'b']);
  });

  it('escapes text', () => {
    expect(wordMotifSvg(layoutWords(['a<b & "c"'], 'x'))).toContain('a&lt;b &amp; &quot;c&quot;');
  });
});
