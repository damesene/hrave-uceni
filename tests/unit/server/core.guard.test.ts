import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The server core runs unchanged on Cloudflare, on Node and in tests: no
 * file it reaches, directly or through others (src/lib/progress and what
 * that imports), may import a provider or a runtime of its own: no
 * Cloudflare, no `node:` modules, nothing from functions/, no package. Every
 * form counts: `import ... from`, `import '...'`, `export ... from`,
 * `import(...)` and `require(...)`, in single or double quotes or
 * backticks. Adapters live outside the core.
 */
const root = resolve(import.meta.dirname, '..', '..', '..');
const core = join(root, 'server', 'core');

const SPECIFIER = /(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+|\brequire\s*\(\s*)(['"`])([^'"`]+)\1/g;

/** The specifiers a file imports, in any form (comments removed first). */
function importsOf(code: string): string[] {
  const bare = code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
  return [...bare.matchAll(SPECIFIER)].map((m) => m[2]);
}

/** The file a relative specifier names (`./x.js` is `./x.ts` in the sources). */
function resolveFile(from: string, specifier: string): string | null {
  const base = resolve(dirname(from), specifier);
  for (const candidate of [
    base,
    base.replace(/\.js$/, '.ts'),
    `${base}.ts`,
    join(base, 'index.ts'),
  ])
    if (existsSync(candidate) && candidate.endsWith('.ts')) return candidate;
  return null;
}

/** Every file the core reaches, with the problems found on the way. */
function walk(): { files: string[]; problems: string[] } {
  const start = readdirSync(core)
    .filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'))
    .map((f) => join(core, f));
  const seen = new Set<string>();
  const problems: string[] = [];
  const queue = [...start];
  while (queue.length) {
    const file = queue.pop()!;
    if (seen.has(file)) continue;
    seen.add(file);
    const name = relative(root, file);
    if (name.startsWith('functions/')) problems.push(`${name}: the core reaches functions/`);
    const code = readFileSync(file, 'utf8');
    if (/\bR2Bucket\b|\bPagesFunction\b|\bprocess\.|\bBuffer\./.test(code))
      problems.push(`${name}: uses a runtime's own API`);
    for (const specifier of importsOf(code)) {
      if (!specifier.startsWith('.')) {
        problems.push(`${name} imports ${specifier}`);
        continue;
      }
      const target = resolveFile(file, specifier);
      if (target) queue.push(target);
      else problems.push(`${name} imports ${specifier}, which is not a source file`);
    }
  }
  return { files: [...seen].map((f) => relative(root, f)).sort(), problems };
}

describe('server/core reaches no provider', () => {
  const { files, problems } = walk();

  it('follows the imports through the shared logic', () => {
    expect(files).toContain('server/core/router.ts');
    expect(files).toContain('src/lib/progress/apply.ts');
  });

  it('imports nothing of Cloudflare, Node, functions/ or a package, anywhere', () => {
    expect(problems).toEqual([]);
  });

  it('sees every form of import', () => {
    const code = [
      `import a from "node:fs";`,
      `import 'cloudflare:workers';`,
      'export { b } from `../../functions/x.js`;',
      `const c = await import('node:crypto');`,
      `const d = require("x");`,
      `// import 'commented-out';`,
      `/* import "also-not" */`,
    ].join('\n');
    expect(importsOf(code)).toEqual([
      'node:fs',
      'cloudflare:workers',
      '../../functions/x.js',
      'node:crypto',
      'x',
    ]);
  });
});
