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
  // Every transition and animate directive takes its parameters through motion(), so
  // reduced motion reaches it; one without parameters would run at its default length.
  const src = join(import.meta.dirname, '..');
  const files = (readdirSync(src, { recursive: true }) as string[]).filter((f) =>
    f.endsWith('.svelte'),
  );
  // `in:fade|local={...}`, possibly over several lines.
  const DIRECTIVE = /\b(?:in|out|transition|animate):[\w.]+(?:\|[a-z]+)*(?:=\{[^}]*\}?)?/g;

  it('finds the components', () => {
    expect(files.length).toBeGreaterThan(10);
  });

  it.each(files)('%s passes every transition through motion()', (file) => {
    // Markup only: CSS (`transition:opacity`) and comments are not directives.
    const source = readFileSync(join(src, file), 'utf8')
      .replace(/<style[\s\S]*?<\/style>/g, '')
      .replace(/<!--[\s\S]*?-->/g, '');
    for (const [directive] of source.matchAll(DIRECTIVE)) {
      expect(directive, `${file}: ${directive}`).toMatch(/=\{\s*motion\(/);
    }
  });
});
