// @vitest-environment jsdom
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

describe('motion with the system set to reduce motion', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it('makes a transition instant without being told', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('prefers-reduced-motion: reduce'),
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    vi.resetModules();
    const { motion } = await import('./motion.js');
    expect(motion({ x: 30, duration: 280 })).toEqual({ x: 30, duration: 0, delay: 0 });
  });
});

describe('Svelte transitions', () => {
  // Every transition directive takes its parameters through motion(), so reduced motion
  // reaches it; a transition without parameters would run at its default length.
  const dir = join(import.meta.dirname, 'components');
  const files = readdirSync(dir).filter((f) => f.endsWith('.svelte'));

  it.each(files)('%s passes every transition through motion()', (file) => {
    const source = readFileSync(join(dir, file), 'utf8');
    for (const [directive] of source.matchAll(/\b(?:in|out|transition):[a-z]+(?:=\{[^}]*\}?)?/g)) {
      expect(directive, `${file}: ${directive}`).toMatch(/=\{motion\(/);
    }
  });
});
