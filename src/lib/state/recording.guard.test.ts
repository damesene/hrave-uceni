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
 *   request of their own; both send through `api-transport.ts` (the network,
 *   or in `pnpm dev` only the dev account's in-page API, `src/lib/dev/`,
 *   which no build contains: `scripts/build-guard.ts`).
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

/**
 * Hosts of a mixed round (the garden's watering): they play other games for a
 * question each and record one game per subject through them.
 */
const MIXED_HOSTS = ['WateringRound.svelte'];

const all = readdirSync(components)
  .filter((f) => f.endsWith('.svelte'))
  .map((f) => ({ file: f, code: script(join(components, f)) }))
  .filter(({ code }) => code.includes('timer.start('));
const games = all.filter((g) => !MIXED_HOSTS.includes(g.file));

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

describe('a mixed round records one game per subject, sent once (Garden v2)', () => {
  const host = all.find((g) => g.file === 'WateringRound.svelte')!.code;
  const raw = readFileSync(join(components, 'WateringRound.svelte'), 'utf8');

  it('each subject a recorder with the round id; the questions through it', () => {
    expect(host).toMatch(/gameRecorder\(GAMES\[s\], GARDEN_VARIANT, \{ round \}\)/);
    expect(host).toMatch(/questionRecorder\(/);
    expect(host).toMatch(/\.recordGame\(/);
    expect(host).toMatch(/\broundEnded\(\)/);
  });

  it('every game it plays gets the part (no recording, timer or strip of its own)', () => {
    const tags = [...raw.matchAll(/<(Quiz|ProblemsGame|ClockGame)\b[\s\S]*?\/>/g)];
    expect(tags.map((t) => t[1]).sort()).toEqual(['ClockGame', 'ProblemsGame', 'Quiz']);
    for (const [tag] of tags) expect(tag).toMatch(/part=\{part\(index, '\w+'\)\}/);
    for (const game of ['Quiz.svelte', 'ProblemsGame.svelte', 'ClockGame.svelte']) {
      const code = script(join(components, game));
      expect(code, game).toMatch(/[pP]art\?\.record \?\?\s*gameRecorder\(/);
      expect(code, game).toMatch(/if \(!(part|roundPart)\) timer\.start\(\)/);
    }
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
    // The dev account (pnpm dev only) answers the API in the page; never in a build.
    if (ALLOWED.includes(file) || file.startsWith('lib/dev/')) return;
    const code = script(join(src, file));
    expect(code, `${relative(src, join(src, file))} calls the API`).not.toMatch(
      /['"`]\/api\/|sendBeacon|\bAPI\./,
    );
  });
});

describe('one transport (A2)', () => {
  const files = (readdirSync(src, { recursive: true }) as string[])
    .map((f) => f.split('\\').join('/'))
    .filter((f) => /\.(svelte|ts)$/.test(f) && !f.endsWith('.test.ts'));
  const using = (pattern: RegExp) => files.filter((f) => pattern.test(script(join(src, f))));

  it('only the account and the parent view send through it', () => {
    expect(
      using(/\bapi(Fetch|Beacon)\b/).filter((f) => f !== 'lib/state/api-transport.ts'),
    ).toEqual(['lib/state/account.svelte.ts', 'lib/state/parent-api.ts']);
  });

  it('only the dev account replaces it', () => {
    const replacing = using(/\bsetApiTransport\b/).filter(
      (f) => f !== 'lib/state/api-transport.ts',
    );
    expect(replacing.length).toBeGreaterThan(0);
    expect(replacing.every((f) => f.startsWith('lib/dev/'))).toBe(true);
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
