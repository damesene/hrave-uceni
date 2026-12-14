import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DEV_MARKER, DEV_PREFIX } from './marker.js';
import { KEY_PREFIX } from '#lib/state/storage.js';

/**
 * The dev account stays out of the app (CLAUDE.md "Dev account"): one entry
 * point loads `src/lib/dev/`, by a dynamic import behind
 * `import.meta.env.DEV`; nothing else in the app names it. Its storage
 * prefix never overlaps the app's. `scripts/build-guard.ts` checks the
 * build itself.
 */
const src = join(import.meta.dirname, '..', '..');
const ENTRY = 'hooks.client.ts';

const appFiles = (readdirSync(src, { recursive: true }) as string[])
  .map((f) => f.split('\\').join('/'))
  .filter(
    (f) => /\.(svelte|ts|js)$/.test(f) && !/\.test\.ts$/.test(f) && !f.startsWith('lib/dev/'),
  );

/** An import of it: `#lib/dev/...`, `../lib/dev/...`, `./dev/...`. */
const DEV_IMPORT = /['"][^'"\s]*\blib\/dev\/|['"]\.\.?\/dev\//;

describe('the dev account is loaded in one place', () => {
  it('only the entry point imports src/lib/dev', () => {
    const users = appFiles.filter((f) => DEV_IMPORT.test(readFileSync(join(src, f), 'utf8')));
    expect(users).toEqual([ENTRY]);
  });

  it('the entry point loads it dynamically, behind import.meta.env.DEV', () => {
    const code = readFileSync(join(src, ENTRY), 'utf8');
    expect(code).not.toMatch(/^import[^;]*lib\/dev/m);
    expect(code.match(/#lib\/dev\//g)).toHaveLength(1);
    expect(code).toMatch(/if \(import\.meta\.env\.DEV\)\s*return import\('#lib\/dev\/index\.js'\)/);
  });

  it('nothing outside it names the dev marker', () => {
    const naming = appFiles.filter((f) => readFileSync(join(src, f), 'utf8').includes(DEV_MARKER));
    expect(naming).toEqual([]);
  });

  it('its storage prefix never mixes with the app keys', () => {
    expect(DEV_PREFIX.startsWith(KEY_PREFIX)).toBe(false);
    expect(KEY_PREFIX.startsWith(DEV_PREFIX)).toBe(false);
  });
});
