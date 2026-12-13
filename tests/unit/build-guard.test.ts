import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { devLeaks } from '../../scripts/build-guard.js';
import { DEV_MARKER } from '../../src/lib/dev/marker.js';

/** `pnpm build` runs scripts/build-guard.ts on build/; here its scan on made-up builds. */
describe('build guard', () => {
  const dirs: string[] = [];
  afterEach(() => {
    for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
  });

  function build(files: Record<string, string>): string {
    const dir = mkdtempSync(join(tmpdir(), 'hrave-uceni-build-'));
    dirs.push(dir);
    for (const [name, content] of Object.entries(files)) {
      mkdirSync(join(dir, name, '..'), { recursive: true });
      writeFileSync(join(dir, name), content);
    }
    return dir;
  }

  it('passes a build without the dev account', () => {
    expect(
      devLeaks(build({ 'index.html': '<html></html>', '_app/a.js': 'hrave-uceni:grade' })),
    ).toEqual([]);
  });

  it('finds the dev marker in any chunk', () => {
    const dir = build({ '_app/immutable/chunks/x.js': `const p="${DEV_MARKER}:store:"` });
    expect(devLeaks(dir)).toEqual([
      { file: join('_app', 'immutable', 'chunks', 'x.js'), text: DEV_MARKER },
    ]);
  });
});
