/**
 * The worst realistic POST /api/results (accounts plan, F1 review): a child
 * with 2,000 items in progress.json who played 40 games today, sending the
 * 41st (or, after a day offline, 10 games at once). Runs the real handler
 * against an in-memory bucket, so only CPU is measured, no storage.
 */
import { results, type Env } from '../../functions/_lib/api.ts';
import { signSession } from '../../functions/_lib/session.ts';
import type { ResultsBatch } from '../../src/lib/progress/batch.ts';
import {
  formatFile,
  historyIndexKey,
  historyKey,
  progressKey,
  userKey,
  type HistoryFile,
  type ProgressFile,
} from '../../src/lib/progress/files.ts';
import { MemoryBucket } from '../../tests/unit/api/memory-bucket.ts';

export const NOW = Date.parse('2026-12-13T18:00:00.000Z');
const KEY = 'bench-session-key';
const ORIGIN = 'https://hrave-uceni.test';
const ANSWERS_PER_GAME = 20;
const at = (minute: number) => new Date(NOW - (400 - minute) * 60_000).toISOString();

function game(i: number) {
  return {
    id: `game-${String(i).padStart(8, '0')}`,
    game: 'math:problems' as const,
    started: at(i * 5),
    finished: true,
    result: { correct: 18, total: 20, mode: 'score' as const },
    seconds: 240,
    answers: Array.from({ length: ANSWERS_PER_GAME }, (_, k) => ({
      item: `math:${(i * 7 + k) % 50}+${k}`,
      right: k % 4 !== 0,
      at: at(i * 5 + 1),
    })),
    practised: [],
  };
}

/** The files before the request, as text (what R2 holds). */
export function files(): Map<string, string> {
  const login = 'anicka';
  const items: ProgressFile['items'] = {};
  for (let i = 0; i < 2000; i++)
    items[`math:${i % 100}+${Math.floor(i / 100)}`] = {
      l: (i % 4) + 1,
      r: 5,
      w: 2,
      t: at(i % 300),
    };
  const progress: ProgressFile = {
    version: 1,
    grade: '2',
    updated: at(0),
    items,
    best: { 'math:problems': { correct: 20, total: 20, mode: 'score', stars: 3, at: at(0) } },
    applied: Array.from({ length: 200 }, (_, i) => `batch-${String(i).padStart(8, '0')}`),
  };
  const history: HistoryFile = {
    version: 1,
    day: '2026-12-13',
    games: Array.from({ length: 40 }, (_, i) => ({ ...game(i), batches: [`old-${i}`] })),
  };
  const user = {
    version: 1,
    login,
    name: 'Anička',
    avatar: '',
    grade: '2',
    created: at(0),
    password: { algorithm: 'PBKDF2-SHA256', iterations: 10_000, salt: 'AAAA', hash: 'AAAA' },
    pin: null,
    sessionVersion: 1,
    failedLogins: 0,
    lastAttempt: null,
  };
  return new Map([
    [userKey(login), formatFile(user)],
    [progressKey(login, '2'), formatFile(progress)],
    [historyKey(login, '2', '2026-12-13'), formatFile(history)],
    [historyIndexKey(login, '2'), formatFile({ version: 1, days: ['2026-12-13'] })],
  ]);
}

export function batch(games: number, n: number): ResultsBatch {
  return {
    version: 1,
    id: `bench-${String(n).padStart(8, '0')}`,
    games: Array.from({ length: games }, (_, i) => game(40 + i)),
  };
}

/** Runs `count` requests, each on fresh copies of the files; resolves the statuses seen. */
export async function run(games: number, count: number): Promise<number[]> {
  const cookie = `hu_session=${await signSession(
    { user: 'anicka', version: 1, expires: NOW + 86_400_000 },
    KEY,
  )}`;
  const texts = files();
  const statuses: number[] = [];
  for (let n = 0; n < count; n++) {
    const bucket = new MemoryBucket();
    for (const [key, text] of texts) bucket.set(key, text);
    const env: Env = { DATA: bucket, SESSION_KEY: KEY };
    const request = new Request(`${ORIGIN}/api/results`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: ORIGIN, cookie },
      body: JSON.stringify(batch(games, n)),
    });
    statuses.push((await results(request, env, NOW)).status);
  }
  return statuses;
}

/** Sizes of the files, for the record. */
export function sizes(): Record<string, number> {
  return Object.fromEntries([...files()].map(([k, v]) => [k.split('/').at(-1)!, v.length]));
}
