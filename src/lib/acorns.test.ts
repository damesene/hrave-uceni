import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { acornPlain, acorns, acornText, acornWords } from './acorns.js';

describe('acorn texts', () => {
  it('says the amount with the Czech plural', () => {
    expect(acornWords(acorns(1))).toBe('1\u00a0žalud');
    expect(acornWords(acorns(3))).toBe('3\u00a0žaludy');
    expect(acornWords(acorns(5))).toBe('5\u00a0žaludů');
    expect(acornWords(acorns(0))).toBe('0\u00a0žaludů');
    expect(acornWords(acorns(2, '+'))).toBe('+2\u00a0žaludy');
  });

  it('keeps amounts as parts and writes the rest in', () => {
    const text = acornText`Přidat ${acorns(10)}? ${'Anička'} bude mít ${acorns(53)}.`;
    expect(text).toEqual(['Přidat ', { acorns: 10 }, '? Anička bude mít ', { acorns: 53 }, '.']);
    expect(acornPlain(text)).toBe('Přidat 10\u00a0žaludů? Anička bude mít 53\u00a0žaludů.');
    expect(acornText`${acorns(1)}`).toEqual([{ acorns: 1 }]);
  });
});

/** The chestnut emoji, written as an escape so this file does not hold it. */
const CHESTNUT = '\u{1F330}';

describe('the acorn is drawn (owner, 2026-12-13)', () => {
  const src = join(import.meta.dirname, '..');
  const files = (readdirSync(src, { recursive: true }) as string[])
    .map((f) => f.split('\\').join('/'))
    .filter((f) => /\.(ts|svelte|js|css|html)$/.test(f))
    // The dev panel is not the app (it never reaches the build).
    .filter((f) => !f.startsWith('lib/dev/'));

  it('finds the sources', () => expect(files.length).toBeGreaterThan(100));

  it.each(files)('%s has no chestnut emoji (use Acorn or AcornAmount)', (file) => {
    expect(readFileSync(join(src, file), 'utf8').includes(CHESTNUT)).toBe(false);
  });
});
