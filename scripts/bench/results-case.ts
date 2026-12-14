/**
 * The worst realistic POST /api/results (accounts plan, F1 review): a child
 * with 2,000 items in progress.json who played 40 games today, sending the
 * 41st (or, after a day offline, 10 games at once); with F6 the acorns too,
 * against a full nest.json (with F6b the garden with every area full, the
 * feeder and the wishes) and 50 garden changes riding along (plants moved in
 * a mixed bed where the others must make room, the slowest kind of move).
 * `games` 0 is the worst
 * purchase instead (POST /api/shop of an item, which reads the progress for
 * its unlock).
 * Runs the real API core
 * (through its router) against the in-memory store, so only CPU is
 * measured, no storage.
 */
import { MemoryStore } from '../../server/core/memory-store.ts';
import { handle } from '../../server/core/router.ts';
import { signSession } from '../../server/core/session.ts';
import { MAX_CHANGES } from '../../src/lib/economy/changes.ts';
import { GARDEN } from '../../src/lib/economy/numbers.ts';
import { emptyWallet, walletKey, type WalletFile } from '../../src/lib/economy/wallet.ts';
import {
  cellsOf,
  emptyGarden,
  moveTarget,
  movePlant,
  type GardenState,
  type Plant,
} from '../../src/lib/garden/garden.ts';
import { AREA_IDS, areaSeeds } from '../../src/lib/garden/seeds.ts';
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

export const NOW = Date.parse('2026-12-13T18:00:00.000Z');
const KEY = 'bench-session-key';
const ORIGIN = 'https://hrave-uceni.test';
const ANSWERS_PER_GAME = 20;
const at = (minute: number) => new Date(NOW - (400 - minute) * 60_000).toISOString();

function game(i: number) {
  return {
    id: `game-${String(i).padStart(8, '0')}`,
    game: 'math:problems' as const,
    // One account, both grades: their games alternate.
    grade: i % 2 === 0 ? '2' : '1',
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
    updated: at(0),
    items,
    best: Object.fromEntries(
      ['1', '2'].map((grade) => [
        grade,
        { 'math:problems': { correct: 20, total: 20, mode: 'score', stars: 3, at: at(0) } },
      ]),
    ),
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
    created: at(0),
    password: { algorithm: 'PBKDF2-SHA256', iterations: 10_000, salt: 'AAAA', hash: 'AAAA' },
    pin: null,
    sessionVersion: 1,
    failedLogins: 0,
    lastAttempt: null,
  };
  // A wallet as full as it gets: every list at its cap, ten days of counters.
  const wallet: WalletFile = {
    ...emptyWallet(at(0)),
    acorns: 500,
    games: 400,
    applied: Array.from({ length: 200 }, (_, i) => `batch-${String(i).padStart(8, '0')}`),
    days: Object.fromEntries(
      Array.from({ length: 10 }, (_, i) => [
        `2026-12-${String(4 + i).padStart(2, '0')}`,
        {
          g: 15,
          // Each grade's three challenges, paid under `<grade>:<id>`.
          c: ['1:games', '1:right', '1:gold', '2:games', '2:right', '2:gold'],
        },
      ]),
    ),
    parts: {
      // "Garden v2": every area open, 6 columns, every cell but one taken.
      garden: {
        ...emptyGarden(),
        areas: Object.fromEntries(
          AREA_IDS.map((area, i) => [
            area,
            {
              columns: GARDEN.maxColumns,
              plants:
                i === 0
                  ? MIXED
                  : CELLS.slice(0, -1).map(([col, row]) => ({
                      seed: areaSeeds(area).find((s) => s.kind === 'flower')!.id,
                      col,
                      row,
                      growth: 8,
                      produce: 2,
                      cared: true,
                    })),
            },
          ]),
        ),
        water: 3,
        games: 399,
        weeds: 2,
        basket: { apple: GARDEN.basketMax, carrot: GARDEN.basketMax, hazelnut: 5 },
      },
      feeder: {
        version: 1,
        food: 'apple',
        visitor: { id: 'squirrel', day: '2026-12-12' },
        visited: ['squirrel', 'sparrow', 'jay', 'hare', 'deer', 'badger'],
      },
      wishes: {
        version: 1,
        open: null,
        made: 30,
        lastDay: '2026-12-10',
        games: 4,
        fulfilled: ['ladybird-flower', 'snail-lettuce'],
        joy: null,
      },
    },
  };
  return new Map([
    [userKey(login), formatFile(user)],
    [walletKey(login), formatFile(wallet)],
    [progressKey(login), formatFile(progress)],
    [historyKey(login, '2026-12-13'), formatFile(history)],
    [historyIndexKey(login), formatFile({ version: 1, days: ['2026-12-13'] })],
  ]);
}

/** The bed's cells, column by column. */
const CELLS = Array.from({ length: GARDEN.maxColumns * GARDEN.rows }, (_, i) => [
  Math.floor(i / GARDEN.rows),
  i % GARDEN.rows,
]);

const grown = (seed: string, col: number, row: number): Plant => ({
  seed,
  col,
  row,
  growth: 8,
  produce: 2,
  cared: true,
});
/** The first area: a tree, bushes and flowers, one cell free. */
const MIXED: Plant[] = [
  grown('apple', 0, 0),
  grown('currant', 2, 0),
  grown('lettuce', 3, 0),
  grown('strawberry', 3, 1),
  grown('currant', 4, 0),
  grown('carrot', 5, 0),
];

/**
 * `MAX_CHANGES` moves in the first area that no swap can do, each where the
 * most other plants must make room (found once, by trying every move on the bed as it is
 * then; outside the time measured).
 */
let found: NonNullable<ResultsBatch['changes']> | null = null;
function moves(): NonNullable<ResultsBatch['changes']> {
  found ??= findMoves();
  return found;
}
function findMoves(): NonNullable<ResultsBatch['changes']> {
  const area = AREA_IDS[0];
  let garden: GardenState = {
    ...emptyGarden(),
    areas: { [area]: { columns: GARDEN.maxColumns, plants: MIXED.map((p) => ({ ...p })) } },
  };
  return Array.from({ length: MAX_CHANGES }, (_, i) => {
    let best: { col: number; row: number; toCol: number; toRow: number; moved: number } | null =
      null;
    const plants = garden.areas[area].plants;
    for (let k = 0; k < plants.length; k++) {
      // A different plant first each time, so the moves do not just go back and forth.
      const p = plants[(i + k) % plants.length];
      for (const [toCol, toRow] of CELLS) {
        const block = cellsOf({ ...p, col: toCol, row: toRow });
        const inBlock = ([c, r]: [number, number]) =>
          block.some(([bc, br]) => bc === c && br === r);
        // Only moves no swap can do: a plant crossing the block's edge.
        const split = plants.some((q) => {
          const cells = cellsOf(q);
          const inside = cells.filter(inBlock).length;
          return q !== p && inside > 0 && inside < cells.length;
        });
        if (!split) continue;
        const done = moveTarget(garden, area, p.col, p.row, toCol, toRow);
        if (done.ok && (!best || done.moves.length > best.moved))
          best = { col: p.col, row: p.row, toCol, toRow, moved: done.moves.length };
      }
    }
    const { moved, ...args } = best!;
    void moved;
    garden = movePlant(garden, area, args.col, args.row, args.toCol, args.toRow);
    return { kind: 'move-plant', grade: i % 2 === 0 ? '2' : '1', args: { area, ...args } };
  });
}

export function batch(games: number, n: number): ResultsBatch {
  return {
    version: 1,
    id: `bench-${String(n).padStart(8, '0')}`,
    games: Array.from({ length: games }, (_, i) => game(40 + i)),
    changes: moves(),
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
    const store = new MemoryStore();
    for (const [key, text] of texts) store.set(key, text);
    const body = games
      ? batch(games, n)
      : {
          id: `buy-${String(n).padStart(8, '0')}`,
          kind: 'item',
          tz: 60,
          grade: '2',
          item: 'beanie',
        };
    const request = new Request(`${ORIGIN}/api/${games ? 'results' : 'shop'}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: ORIGIN, cookie },
      body: JSON.stringify(body),
    });
    const ctx = { store, secrets: { sessionKey: KEY }, now: NOW, log: console };
    statuses.push((await handle(request, ctx)).status);
  }
  return statuses;
}

/** Sizes of the files, for the record. */
export function sizes(): Record<string, number> {
  return Object.fromEntries([...files()].map(([k, v]) => [k.split('/').at(-1)!, v.length]));
}
