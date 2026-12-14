/**
 * The parent view's requests on a heavy month (accounts plan, F3): a child
 * with 2,000 items in progress.json who played 40 games of 20 answers on each
 * of 30 days. Runs the real API core (through its router) against stores in
 * memory, so only CPU is measured, no storage.
 */
import type { Context } from '../../server/core/http.ts';
import { MemoryStore } from '../../server/core/memory-store.ts';
import { hashPassword } from '../../server/core/password.ts';
import { handle } from '../../server/core/router.ts';
import { signParentToken, signSession } from '../../server/core/session.ts';
import type { Store, StoredBytes } from '../../server/core/store.ts';
import {
  formatFile,
  historyIndexKey,
  historyKey,
  parseHistory,
  parseProgress,
  progressKey,
  userKey,
  type HistoryFile,
  type ProgressFile,
} from '../../src/lib/progress/files.ts';

/**
 * R2 for reading only, holding each file's bytes as R2 hands them over (the
 * memory store of the tests has no `readStream`, so the core would encode
 * the text on every read, CPU that R2 does not spend in the Worker).
 */
class BytesStore implements Store {
  readonly #files = new Map<string, { text: string; bytes: Uint8Array }>();
  constructor(texts: Map<string, string>) {
    for (const [key, text] of texts)
      this.#files.set(key, { text, bytes: new TextEncoder().encode(text) });
  }
  async read(key: string) {
    const file = this.#files.get(key);
    return file ? { text: file.text, version: 'v' } : null;
  }
  async readStream(key: string): Promise<StoredBytes | null> {
    const file = this.#files.get(key);
    if (!file) return null;
    return {
      size: file.bytes.byteLength,
      // R2 streams the bytes from storage; here one chunk, as from memory.
      body: new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(file.bytes);
          controller.close();
        },
      }),
    };
  }
  async write(): Promise<null> {
    throw new Error('read only');
  }
  async delete(): Promise<void> {
    throw new Error('read only');
  }
}

let reading: BytesStore | null = null;

export const NOW = Date.parse('2026-12-31T18:00:00.000Z');
const KEY = 'bench-session-key';
const ORIGIN = 'https://hrave-uceni.test';
export const DAYS = 30;
export const GAMES_PER_DAY = 40;
const ANSWERS_PER_GAME = 20;

const dayName = (d: number) => `2026-12-${String(d + 1).padStart(2, '0')}`;

function day(d: number): HistoryFile {
  const name = dayName(d);
  return {
    version: 1,
    day: name,
    games: Array.from({ length: GAMES_PER_DAY }, (_, i) => {
      const at = `${name}T${String(6 + Math.floor(i / 4)).padStart(2, '0')}:${String((i % 4) * 15).padStart(2, '0')}:00.000Z`;
      return {
        id: `game-${name}-${String(i).padStart(4, '0')}`,
        game: 'math:problems' as const,
        // One history for the account: games of both grades in it.
        grade: i % 2 === 0 ? '2' : '1',
        started: at,
        finished: true,
        result: { correct: 15, total: 20, mode: 'score' as const },
        seconds: 240,
        answers: Array.from({ length: ANSWERS_PER_GAME }, (_, k) => {
          const right = k % 4 !== 0;
          return {
            item: `math:${(i * 7 + k) % 50}+${k}`,
            right,
            at,
            ...(right ? {} : { g: String(k + 3) }),
          };
        }),
        practised: [],
        batches: [`batch-${name}-${i}`],
      };
    }),
  };
}

/** The files before the request, as text (what R2 holds). */
export async function files(pin: boolean): Promise<Map<string, string>> {
  const login = 'anicka';
  const items: ProgressFile['items'] = {};
  for (let i = 0; i < 2000; i++)
    items[`math:${i % 100}+${Math.floor(i / 100)}`] = {
      l: (i % 4) + 1,
      r: 5,
      w: 2,
      t: '2026-12-20T10:00:00.000Z',
      ...(i % 4 === 3 ? { k: '2026-12-20T10:00:00.000Z' } : {}),
    };
  const progress: ProgressFile = {
    version: 1,
    updated: '2026-12-30T10:00:00.000Z',
    items,
    best: {},
    applied: Array.from({ length: 200 }, (_, i) => `batch-${String(i).padStart(8, '0')}`),
  };
  const user = {
    version: 1,
    login,
    name: 'Anička',
    avatar: '',
    created: '2026-11-01T00:00:00.000Z',
    password: { algorithm: 'PBKDF2-SHA256', iterations: 10_000, salt: 'AAAA', hash: 'AAAA' },
    pin: pin ? await hashPassword('2468') : null,
    sessionVersion: 1,
    failedLogins: 0,
    lastAttempt: null,
  };
  const map = new Map([
    [userKey(login), formatFile(user)],
    [progressKey(login), formatFile(progress)],
    [
      historyIndexKey(login),
      formatFile({ version: 1, days: Array.from({ length: DAYS }, (_, d) => dayName(d)) }),
    ],
  ]);
  for (let d = 0; d < DAYS; d++) map.set(historyKey(login, dayName(d)), formatFile(day(d)));
  return map;
}

export type Case = 'month' | 'month-parsed' | 'unlock-pin' | 'item' | 'acorns';

let cached: Map<string, string> | null = null;

/** Runs `count` requests of `kind`, each on fresh copies of the files; resolves the statuses seen. */
export async function run(kind: Case, count: number): Promise<number[]> {
  cached ??= await files(true);
  const texts = cached;
  const session = { user: 'anicka', version: 1, expires: NOW + 86_400_000 };
  const cookie = `hu_session=${await signSession(session, KEY)}`;
  const token = await signParentToken({ ...session, expires: NOW + 600_000, pin: 0 }, KEY);
  const statuses: number[] = [];
  reading ??= new BytesStore(texts);
  for (let n = 0; n < count; n++) {
    let store: Store = reading;
    if (kind === 'unlock-pin' || kind === 'item' || kind === 'acorns') {
      const memory = new MemoryStore();
      for (const [key, text] of texts) memory.set(key, text);
      store = memory;
    }
    // The acorns' line goes into a heavy day of the month (the 30th), the worst case.
    const now = kind === 'acorns' ? NOW - 86_400_000 : NOW;
    const ctx: Context = { store, secrets: { sessionKey: KEY }, now, log: console };
    const headers = { cookie, origin: ORIGIN, 'x-parent-token': token };
    if (kind === 'month' || kind === 'month-parsed') {
      const res = await handle(
        new Request(`${ORIGIN}/api/parent?month=2026-12&progress=1`, { headers }),
        ctx,
      );
      if (kind === 'month-parsed') {
        // What parsing the month in the API would cost (the design not taken).
        const days = [];
        for (let d = 0; d < DAYS; d++)
          days.push(parseHistory(JSON.parse(texts.get(historyKey('anicka', dayName(d)))!)));
        const progress = parseProgress(JSON.parse(texts.get(progressKey('anicka'))!));
        JSON.stringify({ days, progress });
      }
      await res.arrayBuffer();
      statuses.push(res.status);
    } else if (kind === 'unlock-pin') {
      const res = await handle(
        new Request(`${ORIGIN}/api/parent/unlock`, {
          method: 'POST',
          headers: { ...headers, 'content-type': 'application/json' },
          body: JSON.stringify({ pin: '2468' }),
        }),
        ctx,
      );
      statuses.push(res.status);
    } else if (kind === 'acorns') {
      const res = await handle(
        new Request(`${ORIGIN}/api/parent/acorns`, {
          method: 'POST',
          headers: { ...headers, 'content-type': 'application/json' },
          body: JSON.stringify({
            id: `req-${String(n).padStart(8, '0')}`,
            delta: 10,
            note: 'za úklid',
          }),
        }),
        ctx,
      );
      statuses.push(res.status);
    } else {
      const res = await handle(
        new Request(`${ORIGIN}/api/parent/items`, {
          method: 'POST',
          headers: { ...headers, 'content-type': 'application/json' },
          body: JSON.stringify({ items: ['math:7+8'], action: 'known' }),
        }),
        ctx,
      );
      statuses.push(res.status);
    }
  }
  return statuses;
}

/** Sizes of the files, for the record. */
export async function sizes(): Promise<Record<string, number>> {
  const all = await files(true);
  const day0 = all.get(historyKey('anicka', dayName(0)))!.length;
  return {
    'progress.json': all.get(progressKey('anicka'))!.length,
    'one day': day0,
    month: [...all]
      .filter(([k]) => k.includes('/history/2026'))
      .reduce((n, [, v]) => n + v.length, 0),
  };
}
