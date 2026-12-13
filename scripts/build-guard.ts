/**
 * `pnpm build` runs this after `vite build`: the build must hold nothing of
 * the dev account (`src/lib/dev/`, `pnpm dev` only; CLAUDE.md "Dev
 * account"). It fails on any file under `build/` that contains the dev
 * marker (`DEV_MARKER`, the prefix of everything the dev account stores) or
 * a text only the dev account has.
 *
 *   tsx scripts/build-guard.ts [dir]   default: build
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEV_MARKER } from '../src/lib/dev/marker.ts';

/** Texts that only the dev account has. */
export const DEV_TEXTS = [DEV_MARKER, 'Přihlásit jako Test (dev)', 'setApiTransport'];

/** The files under `dir` holding a dev text, with the text found. */
export function devLeaks(dir: string): { file: string; text: string }[] {
  const files = (
    readdirSync(dir, { recursive: true, withFileTypes: true }) as import('node:fs').Dirent[]
  )
    .filter((e) => e.isFile())
    .map((e) => join(e.parentPath, e.name));
  const leaks: { file: string; text: string }[] = [];
  for (const file of files) {
    if (!/\.(js|mjs|css|html|json|map|txt)$/.test(file)) continue;
    const content = readFileSync(file, 'utf8');
    for (const text of DEV_TEXTS)
      if (content.includes(text)) leaks.push({ file: relative(dir, file), text });
  }
  return leaks;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = resolve(process.argv[2] ?? 'build');
  const leaks = devLeaks(dir);
  if (leaks.length) {
    for (const { file, text } of leaks) console.error(`build-guard: ${file} contains "${text}"`);
    console.error('build-guard: the dev account (src/lib/dev) leaked into the build.');
    process.exit(1);
  }
  console.log(`build-guard: no dev account code in ${relative(process.cwd(), dir) || dir}.`);
}
