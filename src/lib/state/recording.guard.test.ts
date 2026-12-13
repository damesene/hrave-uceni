import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { GAME_IDS } from '#lib/progress/batch.js';

/**
 * Accounts plan, A9 and A2, checked in the source:
 *
 * - every game component makes one `gameRecorder('<game id>')` (each id of
 *   the batch format once); a judged game (rounds with GameProgress, or
 *   GameDone) reports `recordAnswer(` and `recordGame(`; Learn and Pexeso
 *   report `recordPractice(`;
 * - only `account.svelte.ts` (and `parent-api.ts`, the parent view's) talks
 *   to the API (`/api/`, `sendBeacon`), so menus and games never make a
 *   request of their own; both send through `api-transport.ts`.
 */
const src = join(import.meta.dirname, '..', '..');
const components = join(src, 'lib', 'components');

function script(file: string): string {
  const raw = readFileSync(file, 'utf8');
  const code = file.endsWith('.svelte')
    ? [...raw.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join('\n')
    : raw;
  return code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
}

const games = readdirSync(components)
  .filter((f) => f.endsWith('.svelte'))
  .map((f) => ({ file: f, code: script(join(components, f)) }))
  .filter(({ code }) => code.includes('timer.start('));

const PRACTICE_ONLY = ['Learn.svelte', 'Pexeso.svelte'];

describe('every game records (A9)', () => {
  it('finds the games', () => {
    expect(games.map((g) => g.file)).toEqual(
      expect.arrayContaining(['Quiz.svelte', 'ClockGame.svelte']),
    );
    expect(games).toHaveLength(GAME_IDS.length);
  });

  it('each game id has one game', () => {
    const ids = games.map(({ code }) => code.match(/gameRecorder\(\s*'([^']+)'/)?.[1]);
    expect([...ids].sort()).toEqual([...GAME_IDS].sort());
  });

  it.each(games.map((g) => [g.file, g.code] as const))('%s reports its answers', (file, code) => {
    expect(code).toMatch(/\bgameRecorder\(/);
    if (PRACTICE_ONLY.includes(file)) {
      expect(code).toMatch(/\.recordPractice\(/);
      return;
    }
    const judgedGame =
      /import GameProgress|import GameDone|\bjudged\(/.test(code) || code.includes("mode: 'chain'");
    expect(judgedGame, 'a game that is neither judged nor practice-only').toBe(true);
    expect(code).toMatch(/\.recordAnswer\(/);
    expect(code).toMatch(/\.recordGame\(/);
  });
});

describe('only the account talks to the API (A2)', () => {
  const files = (readdirSync(src, { recursive: true }) as string[])
    .map((f) => f.split('\\').join('/'))
    .filter((f) => /\.(svelte|ts)$/.test(f) && !f.endsWith('.test.ts'));

  /** The account's requests, the parent view's (on its page only, on demand) and their transport. */
  const ALLOWED = [
    'lib/state/account.svelte.ts',
    'lib/state/parent-api.ts',
    'lib/state/api-transport.ts',
  ];

  it.each(files)('%s', (file) => {
    if (ALLOWED.includes(file)) return;
    const code = script(join(src, file));
    expect(code, `${relative(src, join(src, file))} calls the API`).not.toMatch(
      /['"`]\/api\/|sendBeacon|\bAPI\./,
    );
  });
});

describe('the parent view calls the API on its own page only (A2, F3)', () => {
  const files = (readdirSync(src, { recursive: true }) as string[])
    .map((f) => f.split('\\').join('/'))
    .filter((f) => /\.(svelte|ts)$/.test(f) && !f.endsWith('.test.ts'));

  it('only the parent page imports parent-api', () => {
    const users = files.filter((f) => /parent-api(\.js)?['"]/.test(script(join(src, f))));
    expect(users).toEqual(['routes/[grade=grade]/me/parent/+page.svelte']);
  });
});
