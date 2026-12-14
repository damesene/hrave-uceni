/**
 * The API's outputs as a record, to prove that a change meant only to be
 * faster changes nothing: every answer and every stored file, byte for byte.
 * Runs the real core (its router) on the in-memory store with a fixed clock
 * and seeded ids over
 * - the bench's worst cases (`scripts/bench/results-case.ts`: 1 and 10 games
 *   with 50 plant moves, a purchase);
 * - long seeded sequences of results batches (games, garden rounds, every
 *   free change, the nest's arrangement, a batch sent twice) and purchases
 *   of every kind, from the bench's full account and from a new one;
 * - the garden's pure rules over seeded beds: every move of every plant
 *   (`moveTarget`, `moveSpots`) and stored gardens parsed (`normalizeGarden`).
 *
 * Usage: `pnpm exec tsx scripts/golden-api.ts save <file>` before the change,
 * `pnpm exec tsx scripts/golden-api.ts check <file>` after it (exit code 1
 * and the first difference when anything differs). The record is not kept
 * in the repository: rules change on purpose, and then the record does too.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { MemoryStore } from '../server/core/memory-store.ts';
import { handle } from '../server/core/router.ts';
import { signSession } from '../server/core/session.ts';
import { FREE_CHANGES } from '../src/lib/economy/changes.ts';
import { PURCHASES } from '../src/lib/economy/purchases.ts';
import { GARDEN } from '../src/lib/economy/numbers.ts';
import {
  emptyGarden,
  moveSpots,
  moveTarget,
  normalizeGarden,
  type GardenState,
} from '../src/lib/garden/garden.ts';
import { AREA_IDS, PRODUCE, SEEDS, areaSeeds } from '../src/lib/garden/seeds.ts';
import { FOODS } from '../src/lib/nest/animals.ts';
import { ITEMS, SCENE_SLOTS, WEAR_SLOTS } from '../src/lib/nest/catalogue.ts';
import { SPELL_IDS } from '../src/lib/nest/spells.ts';
import { WISHES } from '../src/lib/nest/wishes.ts';
import { THING_IDS } from '../src/lib/world/things.ts';
import { GAME_IDS, type BatchGame, type ResultsBatch } from '../src/lib/progress/batch.ts';
import { formatFile, userKey, usersKey } from '../src/lib/progress/files.ts';
import { RECORDED_GRADES } from '../src/lib/progress/grades.ts';
import { NOW, batch as benchBatch, files as benchFiles } from './bench/results-case.ts';

const KEY = 'golden-session-key';
const ORIGIN = 'https://hrave-uceni.test';
const LOGIN = 'anicka';

/** One recorded output: what produced it and its text. */
type Entry = [step: string, text: string];

/** A small seeded generator (mulberry32), so every run makes the same requests. */
function seeded(seed: number) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (n: number) => Math.floor(next() * n);
  const pick = <T>(list: readonly T[]): T => list[int(list.length)];
  return { next, int, pick, chance: (p: number) => next() < p };
}
type Rng = ReturnType<typeof seeded>;

const cookieFor = (now: number) =>
  signSession({ user: LOGIN, version: 1, expires: now + 86_400_000 }, KEY).then(
    (v) => `hu_session=${v}`,
  );

async function post(
  store: MemoryStore,
  path: string,
  body: unknown,
  now: number,
): Promise<{ status: number; text: string }> {
  const request = new Request(`${ORIGIN}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: ORIGIN, cookie: await cookieFor(now) },
    body: JSON.stringify(body),
  });
  const res = await handle(request, { store, secrets: { sessionKey: KEY }, now, log: console });
  return { status: res.status, text: await res.text() };
}

async function get(store: MemoryStore, path: string, now: number) {
  const request = new Request(`${ORIGIN}${path}`, { headers: { cookie: await cookieFor(now) } });
  const res = await handle(request, { store, secrets: { sessionKey: KEY }, now, log: console });
  return { status: res.status, text: await res.text() };
}

/** Every file in the store, by key. */
async function dump(store: MemoryStore, step: string, out: Entry[]): Promise<void> {
  for (const key of (await store.list!('')).sort()) {
    const stored = await store.read(key);
    out.push([`${step} ${key}`, stored?.text ?? '(none)']);
  }
}

function storeOf(texts: Map<string, string>): MemoryStore {
  const store = new MemoryStore();
  for (const [key, text] of texts) store.set(key, text);
  return store;
}

/** A new account: only the user files. */
function newAccount(): Map<string, string> {
  const bench = benchFiles();
  return new Map([
    [userKey(LOGIN), bench.get(userKey(LOGIN))!],
    [usersKey, formatFile({ version: 1, users: { [LOGIN]: { folder: LOGIN, active: true } } })],
  ]);
}

const iso = (ms: number) => new Date(ms).toISOString();

function randomItem(rng: Rng): string {
  switch (rng.int(3)) {
    case 0:
      return `math:${rng.int(20)}${rng.pick(['+', '-'])}${rng.int(10)}`;
    case 1:
      return `en:${rng.pick(['cat', 'dog', 'pen', 'pencil-case', 'red', 'apple'])}:${rng.pick(['cs-en', 'en-cs', 'say'])}`;
    default:
      return `clock:${rng.pick(['digital', 'analog'])}:${rng.pick(['to-clock', 'to-words'])}:${rng.pick(['hour', 'half', 'quarter', 'five'])}`;
  }
}

function randomGame(rng: Rng, n: number, now: number): BatchGame {
  const started = now - rng.int(90) * 60_000;
  const answers = Array.from({ length: rng.int(12) }, () => {
    const right = rng.chance(0.7);
    return {
      item: randomItem(rng),
      right,
      at: iso(started + rng.int(600) * 1000),
      ...(!right && rng.chance(0.5) ? { g: String(rng.int(100)) } : {}),
    };
  });
  const total = Math.max(1, answers.length);
  const variant = rng.chance(0.25) ? rng.pick(['garden', 'garden-weed']) : undefined;
  const finished = rng.chance(0.85);
  return {
    id: `g-${String(n).padStart(8, '0')}`,
    game: rng.pick(GAME_IDS),
    grade: rng.pick(RECORDED_GRADES),
    ...(variant ? { variant } : rng.chance(0.5) ? { variant: 'unit1' } : {}),
    started: iso(started),
    finished,
    ...(finished
      ? {
          result: { correct: rng.int(total + 1), total, mode: 'score' as const },
          seconds: rng.int(900),
        }
      : {}),
    answers,
    practised: rng.chance(0.2) ? [randomItem(rng)] : [],
    tz: rng.pick([0, 60, 120, -300]),
  };
}

const AREA_ARGS = (rng: Rng) => ({
  area: rng.pick(AREA_IDS),
  col: rng.int(GARDEN.maxColumns),
  row: rng.int(GARDEN.rows),
});

/** Arguments a free change or a purchase kind takes (sometimes ones it refuses). */
function randomArgs(kind: string, rng: Rng): Record<string, unknown> {
  switch (kind) {
    case 'pour':
    case 'harvest':
    case 'remove-plant':
      return AREA_ARGS(rng);
    case 'move-plant':
      return { ...AREA_ARGS(rng), toCol: rng.int(GARDEN.maxColumns), toRow: rng.int(GARDEN.rows) };
    case 'basket-food':
      return {
        produce: rng.pick(Object.keys(PRODUCE)),
        to: rng.pick(['owl', ...FOODS.map((f) => f.place)]),
      };
    case 'basket-gift':
      return { wish: rng.pick(WISHES).id };
    case 'collect-honey':
      return rng.chance(0.9) ? {} : { n: 1 };
    case 'item':
      return { item: rng.pick(ITEMS).id };
    case 'recolor':
      return { item: rng.pick(ITEMS).id, hue: rng.int(6) };
    case 'spell':
      return { spell: rng.pick(SPELL_IDS) };
    case 'seed': {
      const seed = rng.pick(SEEDS);
      return {
        seed: seed.id,
        ...AREA_ARGS(rng),
        area: rng.chance(0.8) ? seed.area : rng.pick(AREA_IDS),
      };
    }
    case 'column':
    case 'area':
      return { area: rng.pick(AREA_IDS) };
    case 'build':
      return { thing: rng.pick(THING_IDS) };
    default:
      return {};
  }
}

function randomArrangement(rng: Rng): ResultsBatch['nest'] {
  const of = (slots: readonly string[]) =>
    Object.fromEntries(
      slots.map((slot) => [
        slot,
        rng.chance(0.5)
          ? null
          : (ITEMS.find((i) => 'slot' in i && i.slot === slot && rng.chance(0.5))?.id ?? null),
      ]),
    );
  const tricks = ITEMS.filter((i) => 'trick' in i)
    .filter(() => rng.chance(0.3))
    .slice(0, 3)
    .map((i) => i.id);
  return { worn: of(WEAR_SLOTS), placed: of(SCENE_SLOTS), ...(tricks.length ? { tricks } : {}) };
}

/** `steps` requests from `start`, the clock moving on; every answer and, every 10 steps, the files. */
async function sequence(
  name: string,
  texts: Map<string, string>,
  seed: number,
  steps: number,
  out: Entry[],
): Promise<void> {
  const rng = seeded(seed);
  const store = storeOf(texts);
  let now = NOW;
  let games = 0;
  let last: ResultsBatch | null = null;
  for (let s = 0; s < steps; s++) {
    now += rng.int(300) * 60_000 + rng.int(60_000);
    const step = `${name} #${s}`;
    if (rng.chance(0.4)) {
      // Seeds more often than the rest, so the beds fill up.
      const kind = rng.chance(0.3) ? 'seed' : rng.pick(Object.keys(PURCHASES));
      const body = {
        id: `buy-${seed}-${String(s).padStart(6, '0')}`,
        kind,
        tz: rng.pick([0, 60, -300]),
        grade: rng.pick(RECORDED_GRADES),
        ...randomArgs(kind, rng),
      };
      const res = await post(store, '/api/shop', body, now);
      out.push([`${step} shop ${kind} ${res.status}`, res.text]);
    } else {
      const batch: ResultsBatch =
        last && rng.chance(0.08)
          ? last
          : {
              version: 1,
              id: `batch-${seed}-${String(s).padStart(6, '0')}`,
              games: Array.from({ length: rng.int(4) }, () => randomGame(rng, games++, now)),
              ...(rng.chance(0.2) ? { nest: randomArrangement(rng) } : {}),
            };
      if (batch !== last && rng.chance(0.6)) {
        const kinds = Object.keys(FREE_CHANGES);
        batch.changes = Array.from({ length: 1 + rng.int(12) }, () => {
          const kind = rng.pick(kinds);
          return { kind, grade: rng.pick(RECORDED_GRADES), args: randomArgs(kind, rng) };
        });
      }
      if (!batch.games.length && !batch.changes && !batch.nest)
        batch.games.push(randomGame(rng, games++, now));
      last = batch;
      const res = await post(store, '/api/results', batch, now);
      out.push([`${step} results ${res.status}`, res.text]);
    }
    if (s % 10 === 9) await dump(store, step, out);
  }
  const progress = await get(store, '/api/progress', now);
  out.push([`${name} progress ${progress.status}`, progress.text]);
  await dump(store, `${name} end`, out);
}

/** A seeded bed of one area: its seeds placed where they fit, sometimes over each other (dropped when parsed). */
function randomGarden(rng: Rng): { garden: GardenState; area: string } {
  const area = rng.pick(AREA_IDS);
  const columns = 1 + rng.int(GARDEN.maxColumns);
  const plants = Array.from({ length: rng.int(10) }, () => ({
    seed: rng.chance(0.95) ? rng.pick(areaSeeds(area)).id : rng.pick(SEEDS).id,
    col: rng.int(columns + 1),
    row: rng.int(GARDEN.rows + (rng.chance(0.05) ? 1 : 0)),
    growth: rng.int(10),
    produce: rng.int(5),
    cared: rng.chance(0.5),
  }));
  const raw = {
    ...emptyGarden(),
    areas: { [area]: { columns: rng.chance(0.05) ? columns + 3 : columns, plants } },
    water: rng.int(8),
    games: rng.int(100),
    weeds: rng.int(5),
    basket: { apple: rng.int(12), nothing: 2 },
  };
  return { garden: normalizeGarden(raw), area };
}

function gardenRules(out: Entry[]): void {
  const rng = seeded(7);
  for (let g = 0; g < 400; g++) {
    const { garden, area } = randomGarden(rng);
    const lines: unknown[] = [garden];
    for (const p of garden.areas[area].plants) {
      lines.push(moveSpots(garden, area, p.col, p.row));
      for (let c = -1; c <= GARDEN.maxColumns; c++)
        for (let r = -1; r <= GARDEN.rows; r++)
          lines.push(moveTarget(garden, area, p.col, p.row, c, r));
    }
    out.push([`garden ${g}`, JSON.stringify(lines)]);
  }
}

async function record(): Promise<Entry[]> {
  const out: Entry[] = [];
  for (const games of [1, 10, 0]) {
    const store = storeOf(benchFiles());
    const res = games
      ? await post(store, '/api/results', benchBatch(games, 0), NOW)
      : await post(
          store,
          '/api/shop',
          { id: 'buy-00000000', kind: 'item', tz: 60, grade: '2', item: 'beanie' },
          NOW,
        );
    out.push([`bench ${games} ${res.status}`, res.text]);
    await dump(store, `bench ${games}`, out);
  }
  await sequence('full', benchFiles(), 1, 250, out);
  await sequence('new', newAccount(), 2, 250, out);
  await sequence('new2', newAccount(), 3, 400, out);
  gardenRules(out);
  return out;
}

const [mode, file] = process.argv.slice(2);
if ((mode !== 'save' && mode !== 'check') || !file) {
  console.error('usage: tsx scripts/golden-api.ts save|check <file>');
  process.exit(2);
}
const out = await record();
if (mode === 'save') {
  writeFileSync(file, JSON.stringify(out));
  console.log(`saved ${out.length} outputs to ${file}`);
} else {
  const saved = JSON.parse(readFileSync(file, 'utf8')) as Entry[];
  let differ = saved.length !== out.length;
  for (let i = 0; i < Math.max(saved.length, out.length); i++) {
    const [a, b] = [saved[i], out[i]];
    if (a?.[0] === b?.[0] && a?.[1] === b?.[1]) continue;
    console.error(`first difference at ${i}: ${a?.[0]} / ${b?.[0]}`);
    console.error(`saved:   ${a?.[1].slice(0, 400)}`);
    console.error(`now:     ${b?.[1].slice(0, 400)}`);
    differ = true;
    break;
  }
  if (differ) process.exit(1);
  console.log(`all ${out.length} outputs identical`);
}
