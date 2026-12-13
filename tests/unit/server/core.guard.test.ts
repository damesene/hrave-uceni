import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The server core runs unchanged on Cloudflare, on Node and in tests: it
 * imports no provider or runtime of its own (Cloudflare, Node built-ins,
 * the Pages wiring in functions/). Adapters live outside it.
 */
const core = join(import.meta.dirname, '..', '..', '..', 'server', 'core');
const files = readdirSync(core).filter((f) => f.endsWith('.ts'));

describe('server/core imports no provider', () => {
  it('finds the core', () => expect(files).toContain('router.ts'));

  it.each(files)('%s', (file) => {
    const code = readFileSync(join(core, file), 'utf8');
    const imports = [...code.matchAll(/from\s+'([^']+)'/g)].map((m) => m[1]);
    for (const from of imports) {
      expect(from, `${file} imports ${from}`).not.toMatch(/^node:|cloudflare|functions\//);
      expect(from, `${file} imports ${from}`).toMatch(/^\.\.?\//);
    }
    expect(code).not.toMatch(/\bR2Bucket\b|\bPagesFunction\b|\bprocess\./);
  });
});
