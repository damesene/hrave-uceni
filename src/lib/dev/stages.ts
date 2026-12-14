/**
 * Stage presets of the dev account (`pnpm dev` only): `start`, `týden`,
 * `měsíc`, each a list of small steps run in order on a fresh dev user.
 * Every step goes through the real API in the page (`DevServer.request`,
 * with the time of the day it plays), so history, progress, acorns, the
 * garden, the animals and the wishes come from the same code as real play.
 *
 * Extending: a new feature adds a step to `STEPS` (id, label, `run(ctx,
 * params)`) and a line in the stages that should have it.
 */
import { readFile, updateFile } from '../../../server/core/store.js';
import type { Category } from '#lib/content/types.js';
import type { GradeId } from '#lib/curriculum/grades.js';
import { deviceOffset } from '#lib/economy/days.js';
import { emptyWallet, parseWallet, walletKey } from '#lib/economy/wallet.js';
import { fullGrowth, harvestYield, inBasket, openAreas, plantKind } from '#lib/garden/garden.js';
import { GARDEN } from '#lib/economy/numbers.js';
import { GARDEN_VARIANT, WATERING_SIZE, weedVariant } from '#lib/garden/practice.js';
import {
  areaOfGrade,
  areaSeeds,
  isAreaId,
  type AreaId,
  type PlantKind,
} from '#lib/garden/seeds.js';
import { gardenOf, thingsOf } from '#lib/economy/yard.js';
import { getFood } from '#lib/nest/animals.js';
import { isBuilt, THING_IDS, THINGS } from '#lib/world/things.js';
import { gradeSubjects } from '#lib/curriculum/index.js';
import { clockItem, englishItem, mathItem } from '#lib/progress/items.js';
import { ITEMS } from '#lib/nest/catalogue.js';
import { randomId, type ResultsBatch } from '#lib/progress/batch.js';
import { API } from '#lib/state/account.svelte.js';
import { DAY_MS } from './clock.js';
import { gameSpecs, playGame, seeded, type PlayWorld, type Rng } from './play.js';
import type { DevServer } from './api.js';
import { DEV_LOGIN } from './user.js';

/** A grade a stage plays in: its words and how far its math reaches. */
export interface GradeWorld {
  grade: GradeId;
  categories: readonly Category[];
  /** The largest number in the grade's math. */
  mathReach: number;
}

/** What a step works with. */
export interface StageContext {
  server: DevServer;
  /** The dev time ("today" of the stage, ms). */
  now: number;
  /**
   * The grades played, the app's current one first (most games, the
   * garden), then the others (every third game: an account plays every
   * grade, each game names its own).
   */
  grades: readonly GradeWorld[];
  rng: Rng;
  /** The stage's first day, in days before today (what the child has played grows from it). */
  firstDay: number;
  /** What happened, for the panel's log and the tests. */
  log: string[];
}

export interface StageStep<P> {
  id: string;
  label: string;
  run(ctx: StageContext, params: P): Promise<void>;
}

const MINUTE = 60_000;
/** Today's actions happen within this much before now (squeezed when the day is younger). */
const TODAY_SPAN = 120 * MINUTE;

/**
 * `minutes` before now, kept on today: just after midnight the last two hours are squeezed
 * into the time since the day began (the local day and the UTC day, as history files are
 * named by UTC day), so today's games never fall on yesterday. Order is kept.
 */
function earlierToday(now: number, minutes: number): number {
  const local = new Date(now);
  local.setHours(0, 0, 0, 0);
  const since = now - Math.max(local.getTime(), now - (now % DAY_MS));
  return now - minutes * MINUTE * Math.min(1, since / TODAY_SPAN);
}

/** Times of `count` games on the day `daysAgo` before today: the afternoon, or up to now today. */
export function gameTimes(now: number, daysAgo: number, count: number): number[] {
  const minutesBefore = (i: number) => 5 + (count - i) * 20;
  if (daysAgo === 0)
    return Array.from({ length: count }, (_, i) => earlierToday(now, minutesBefore(i)));
  const day = new Date(now - daysAgo * DAY_MS);
  day.setHours(18, 5, 0, 0);
  return Array.from({ length: count }, (_, i) => day.getTime() - minutesBefore(i) * MINUTE);
}

const json = (body: unknown): RequestInit => ({
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
});

/** Sends one batch at time `at`, as the app would. */
export async function sendBatch(server: DevServer, batch: ResultsBatch, at: number): Promise<void> {
  const res = await server.request(API.results, json(batch), at);
  if (!res.ok) throw new Error(`results: ${res.status} ${await res.text()}`);
}

/** One purchase at time `at` in the current grade's page; false (logged) when the shop refuses it. */
export async function shop(
  ctx: StageContext,
  kind: string,
  args: Record<string, unknown>,
  at: number,
): Promise<boolean> {
  const grade = ctx.grades[0].grade;
  const body = { id: randomId(), kind, tz: deviceOffset(new Date(at)), grade, ...args };
  const res = await ctx.server.request(API.shop, json(body), at);
  if (res.ok) return true;
  const reason = ((await res.json().catch(() => ({}))) as { reason?: string }).reason ?? res.status;
  ctx.log.push(`${kind} ${JSON.stringify(args)}: ${reason}`);
  return false;
}

/** The world a grade's games are played in, after `days` days of it (units reached grow). */
function world(grade: GradeWorld, daysPlayed: number): PlayWorld {
  return { ...grade, units: 1 + Math.floor(daysPlayed / 6), days: daysPlayed };
}

/** The grade of the day's `i`th game: the current one, every third game another. */
export function gradeOfGame(grades: readonly GradeWorld[], i: number, day: number): GradeWorld {
  if (grades.length < 2 || i % 3 !== 2) return grades[0];
  return grades[1 + ((day + i) % (grades.length - 1))];
}

/** The time of a step's action on `day` days ago: after that day's games, or before today's. */
function afterGames(ctx: StageContext, day: number): number {
  if (day === 0) return earlierToday(ctx.now, 90);
  const at = new Date(ctx.now - day * DAY_MS);
  at.setHours(18, 10, 0, 0);
  return at.getTime();
}

export interface GamesParams {
  /** Days before today, from the first to the last (0: today). */
  from: number;
  to: number;
  perDay: number;
}

const games: StageStep<GamesParams> = {
  id: 'games',
  label: 'Hry po dnech',
  async run(ctx, { from, to, perDay }) {
    let count = 0;
    for (let day = from; day >= to; day--) {
      const times = gameTimes(ctx.now, day, perDay);
      const list = times.map((t, i) => {
        const played = world(gradeOfGame(ctx.grades, i, day), ctx.firstDay - day);
        return playGame(played, pickSpec(gameSpecs(played), ctx.rng), t, ctx.rng);
      });
      // One batch a day, sent when the day's last game ended.
      await sendBatch(
        ctx.server,
        { version: 1, id: randomId(), games: list },
        day === 0 ? earlierToday(ctx.now, 2) : times.at(-1)! + 3 * MINUTE,
      );
      count += list.length;
    }
    ctx.log.push(`${count} her`);
  },
};

function pickSpec<T>(list: readonly T[], rng: Rng): T {
  return list[Math.floor(rng() * list.length)];
}

const acorns: StageStep<{ count: number }> = {
  id: 'acorns',
  label: 'Žaludy navíc',
  async run(ctx, { count }) {
    await addAcorns(ctx.server, count, ctx.now);
    ctx.log.push(`+${count} 🌰`);
  },
};

/** Adds acorns to the dev wallet by hand (as the README says: a rebuild forgets them). */
export async function addAcorns(server: DevServer, count: number, now: number): Promise<void> {
  const stamp = new Date(now).toISOString();
  await updateFile(
    server.store,
    walletKey(DEV_LOGIN),
    parseWallet,
    () => emptyWallet(stamp),
    (w) => ({
      ...w,
      acorns: w.acorns + count,
    }),
  );
}

/** What the garden step does ("Garden v2"): in the current grade's area, then maybe another's. */
export interface GardenParams {
  day: number;
  /**
   * Columns to buy in the area open (the first area, Záhonek, which the first
   * game opens in any grade; each in order; the API checks order and price).
   */
  columns: number;
  /** Plants of that area by kind (its seed of that kind, one with produce first), at their top left cell. */
  plants: { kind: PlantKind; col: number; row: number }[];
  /** Also open the area of a grade played (the current first) that is not open yet (one purchase). */
  area?: boolean;
}

const garden: StageStep<GardenParams> = {
  id: 'garden',
  label: 'Zahrádka',
  async run(ctx, { day, columns, plants, area }) {
    const at = afterGames(ctx, day);
    const wallet = await readFile(ctx.server.store, walletKey(DEV_LOGIN), parseWallet);
    const open = wallet ? openAreas(gardenOf(wallet.value)) : [];
    const first = open.find(isAreaId);
    if (!first) return;
    let widened = 0;
    for (let i = 0; i < columns; i++) if (await shop(ctx, 'column', { area: first }, at)) widened++;
    let planted = 0;
    const seeds = areaSeeds(first).toSorted((a, b) => Number(!!b.produce) - Number(!!a.produce));
    for (const { kind, col, row } of plants) {
      const seed = seeds.find((s) => s.kind === kind);
      if (seed && (await shop(ctx, 'seed', { seed: seed.id, area: first, col, row }, at)))
        planted++;
    }
    const other = ctx.grades.map((g) => areaOfGrade(g.grade)).find((a) => a && !open.includes(a));
    const opened = area && other ? await shop(ctx, 'area', { area: other }, at) : false;
    ctx.log.push(`${widened} sloupečků, ${planted} rostlin${opened ? `, ${other}` : ''}`);
  },
};

/** Picks every plant's produce into the basket (free changes, one batch at the time of `day`). */
const harvest: StageStep<{ day: number }> = {
  id: 'harvest',
  label: 'Sklizeň',
  async run(ctx, { day }) {
    const wallet = await readFile(ctx.server.store, walletKey(DEV_LOGIN), parseWallet);
    if (!wallet) return;
    const state = gardenOf(wallet.value);
    const grade = ctx.grades[0].grade;
    const changes = Object.entries(state.areas).flatMap(([area, a]) =>
      a.plants
        .filter((p) => harvestYield(p) > 0)
        .map((p) => ({ kind: 'harvest', grade, args: { area, col: p.col, row: p.row } })),
    );
    if (changes.length)
      await sendBatch(
        ctx.server,
        { version: 1, id: randomId(), games: [], changes },
        afterGames(ctx, day),
      );
    ctx.log.push(`sklizeň: ${changes.length}`);
  },
};

/**
 * One watering round through the API, as the app sends it ("💧 Zalít": one
 * mixed round of `WATERING_SIZE` questions across the grade's subjects, one
 * game per subject with the same `round`, in one batch), every answer right,
 * so the can fills; then the can poured, a drop on each plant still growing
 * while water lasts (`pour` free changes in the same batch, applied after
 * its games). English asks the grade's first word, math facts, the clock an
 * analog task.
 */
export async function growOnce(
  server: DevServer,
  grade: GradeId,
  now: number,
  categories: readonly Category[] = [],
): Promise<void> {
  const started = now - 3 * MINUTE;
  const word = categories[0]?.words[0];
  const has = (s: string) => gradeSubjects(grade).some((x) => x.id === s);
  const subjects = [
    ...(has('math') ? (['math'] as const) : []),
    ...(has('english') && word ? (['english'] as const) : []),
    ...(has('world') ? (['world'] as const) : []),
  ];
  if (!subjects.length) return;
  const GAME = { english: 'english:quiz', math: 'math:problems', world: 'world:clock' } as const;
  const itemOf = (subject: (typeof subjects)[number], i: number) =>
    subject === 'english'
      ? englishItem(word!.id, i % 2 ? 'en-cs' : 'cs-en')
      : subject === 'world'
        ? clockItem('analog', 'to-clock', 30)
        : mathItem(i + 1, '+', 1);
  // The questions one subject after another, as the app interleaves them.
  const asked = Array.from({ length: WATERING_SIZE }, (_, i) => subjects[i % subjects.length]);
  const round = randomId();
  const games = subjects.map((subject) => {
    const answers = asked
      .map((s, i) => ({ s, i }))
      .filter(({ s }) => s === subject)
      .map(({ i }, n) => ({
        item: itemOf(subject, n),
        right: true,
        at: new Date(started + (i + 1) * 8000).toISOString(),
      }));
    return {
      id: randomId(),
      game: GAME[subject],
      grade,
      variant: GARDEN_VARIANT,
      started: new Date(started).toISOString(),
      finished: true,
      seconds: 60,
      answers,
      practised: [],
      result: { correct: answers.length, total: answers.length, mode: 'score' as const },
      tz: deviceOffset(new Date(started)),
      round,
    };
  });
  const wallet = await readFile(server.store, walletKey(DEV_LOGIN), parseWallet);
  const garden = gardenOf(wallet?.value ?? emptyWallet(new Date(now).toISOString()));
  const room = Math.min(GARDEN.canSize, garden.water + answersRight(games));
  const changes = Object.entries(garden.areas)
    .flatMap(([area, a]) => (a?.plants ?? []).map((p) => ({ area, p })))
    .filter(({ p }) => p.growth < fullGrowth({ kind: plantKind(p) }))
    .slice(0, room)
    .map(({ area, p }) => ({ kind: 'pour', grade, args: { area, col: p.col, row: p.row } }));
  // No plant still growing: no changes (the batch format takes no empty list).
  const batch = {
    version: 1 as const,
    id: randomId(),
    games,
    ...(changes.length ? { changes } : {}),
  };
  await sendBatch(server, batch, now);
}

const answersRight = (games: { answers: { right: boolean }[] }[]) =>
  games.reduce((n, g) => n + g.answers.filter((a) => a.right).length, 0);

/**
 * Every weed up pulled (owner, 2026-12-14: a weed blocks its plant or cell):
 * one weed's question each, answered right, in one batch (each names its
 * weed's cell, `weedVariant`).
 */
const weeding: StageStep<{ day: number }> = {
  id: 'weeding',
  label: 'Plevel',
  async run(ctx, { day }) {
    const at = afterGames(ctx, day);
    const wallet = await readFile(ctx.server.store, walletKey(DEV_LOGIN), parseWallet);
    const up = wallet ? gardenOf(wallet.value).weeds : [];
    const weeds = up.length;
    if (!weeds) return;
    const grade = ctx.grades[0].grade;
    const word = ctx.grades[0].categories[0]?.words[0];
    const math = gradeSubjects(grade).some((x) => x.id === 'math');
    const games = Array.from({ length: weeds }, (_, i) => {
      const started = at - (weeds - i) * 30_000;
      return {
        id: randomId(),
        game: math || !word ? ('math:problems' as const) : ('english:quiz' as const),
        grade,
        variant: weedVariant(up[i]!),
        started: new Date(started).toISOString(),
        finished: true,
        seconds: 20,
        answers: [
          {
            item: math || !word ? mathItem(2, '+', 3) : englishItem(word.id, 'cs-en'),
            right: true,
            at: new Date(started + 10_000).toISOString(),
          },
        ],
        practised: [],
        result: { correct: 1, total: 1, mode: 'score' as const },
        tz: deviceOffset(new Date(started)),
      };
    });
    await sendBatch(ctx.server, { version: 1, id: randomId(), games }, at);
    ctx.log.push(`plevel: ${weeds}×`);
  },
};

/** Sows one seed at cells of an area, opening the area and widening it first as needed. */
const crop: StageStep<{ day: number; area: AreaId; seed: string; cells: [number, number][] }> = {
  id: 'crop',
  label: 'Zasadit',
  async run(ctx, { day, area, seed, cells }) {
    const at = afterGames(ctx, day);
    const wallet = await readFile(ctx.server.store, walletKey(DEV_LOGIN), parseWallet);
    const state = gardenOf(wallet?.value ?? emptyWallet(new Date(at).toISOString()));
    if (!state.areas[area] && (await shop(ctx, 'area', { area }, at)))
      ctx.log.push(`otevřeno: ${area}`);
    const columns = Math.max(...cells.map(([c]) => c + 1));
    for (let c = state.areas[area]?.columns ?? GARDEN.startColumns; c < columns; c++)
      await shop(ctx, 'column', { area }, at);
    let sown = 0;
    for (const [col, row] of cells)
      if (await shop(ctx, 'seed', { seed, area, col, row }, at)) sown++;
    ctx.log.push(`${seed}: ${sown}×`);
  },
};

/**
 * Food from the basket poured at its feeding place (the free change
 * `basket-food`; food is only grown): the next game brings its animal. A
 * feeding place not built yet ("Postavit", `build`) is built first.
 */
const feeder: StageStep<{ day: number; food: string }> = {
  id: 'feeder',
  label: 'Nasypat',
  async run(ctx, { day, food }) {
    const at = afterGames(ctx, day);
    const place = getFood(food)?.place;
    const thing = THING_IDS.find((id) => THINGS[id].feeding === place);
    const wallet = await readFile(ctx.server.store, walletKey(DEV_LOGIN), parseWallet);
    const value = wallet?.value ?? emptyWallet(new Date(at).toISOString());
    if (thing && !isBuilt(thingsOf(value), thing) && (await shop(ctx, 'build', { thing }, at)))
      ctx.log.push(`postaveno: ${thing}`);
    const produce = inBasket(gardenOf(value), getFood(food)?.produce ?? []);
    if (!produce || !place) {
      ctx.log.push(`${food}: v košíku nic`);
      return;
    }
    const grade = ctx.grades[0].grade;
    await sendBatch(
      ctx.server,
      {
        version: 1,
        id: randomId(),
        games: [],
        changes: [{ kind: 'basket-food', grade, args: { produce, to: place } }],
      },
      at,
    );
    ctx.log.push(`nasypáno: ${food}`);
  },
};

const nest: StageStep<{ day: number; cheapest: number; category?: string }> = {
  id: 'nest',
  label: 'Věci do hnízda',
  async run(ctx, { day, cheapest, category }) {
    const wallet = await readFile(ctx.server.store, walletKey(DEV_LOGIN), parseWallet);
    const owned = new Set(wallet?.value.nest.owned ?? []);
    const items = ITEMS.filter(
      (i) =>
        !owned.has(i.id) &&
        !i.starter &&
        i.unlock.kind === 'none' &&
        !i.requires &&
        (category === undefined || i.category === category),
    )
      .toSorted((a, b) => a.price - b.price)
      .slice(0, cheapest);
    let bought = 0;
    for (const item of items)
      if (await shop(ctx, 'item', { item: item.id }, afterGames(ctx, day))) bought++;
    ctx.log.push(`${bought} věcí do hnízda`);
  },
};

/** Every step a stage can use, by id. */
export const STEPS = { games, acorns, weeding, garden, crop, harvest, feeder, nest } as const;

export type StepCall = {
  [K in keyof typeof STEPS]: {
    step: K;
    params: (typeof STEPS)[K] extends StageStep<infer P> ? P : never;
  };
}[keyof typeof STEPS];

export interface Stage {
  label: string;
  steps: StepCall[];
}

/**
 * The plants of the stages, by kind so every grade's area has them: a
 * flower, a bush (a column), a tree (2 × 2) in the month's four columns.
 */
const GARDEN_WEEK: GardenParams['plants'] = [
  { kind: 'flower', col: 0, row: 0 },
  { kind: 'bush', col: 1, row: 0 },
];
const GARDEN_MONTH: GardenParams['plants'] = [
  { kind: 'flower', col: 0, row: 0 },
  { kind: 'flower', col: 0, row: 1 },
  { kind: 'tree', col: 1, row: 0 },
  { kind: 'bush', col: 3, row: 0 },
];

export const STAGE_IDS = ['start', 'week', 'month'] as const;
export type StageId = (typeof STAGE_IDS)[number];

export const STAGES: Record<StageId, Stage> = {
  start: {
    label: 'start',
    steps: [{ step: 'games', params: { from: 0, to: 0, perDay: 2 } }],
  },
  week: {
    label: 'týden',
    steps: [
      { step: 'games', params: { from: 6, to: 4, perDay: 3 } },
      { step: 'acorns', params: { count: 40 } },
      { step: 'weeding', params: { day: 4 } },
      { step: 'garden', params: { day: 4, columns: 1, plants: GARDEN_WEEK } },
      { step: 'nest', params: { day: 4, cheapest: 1 } },
      // Louka's oats: their grain (food is only grown) feeds the sparrow.
      {
        step: 'crop',
        params: {
          day: 4,
          area: 'meadow',
          seed: 'oats',
          cells: [
            [0, 0],
            [0, 1],
            [1, 0],
          ],
        },
      },
      { step: 'games', params: { from: 3, to: 3, perDay: 3 } },
      { step: 'weeding', params: { day: 3 } },
      { step: 'harvest', params: { day: 3 } },
      // The sparrow fed three times, each brought by the next game: a friend, so a wish comes.
      { step: 'feeder', params: { day: 3, food: 'grain' } },
      { step: 'games', params: { from: 2, to: 2, perDay: 3 } },
      { step: 'feeder', params: { day: 2, food: 'grain' } },
      { step: 'games', params: { from: 1, to: 1, perDay: 3 } },
      { step: 'feeder', params: { day: 1, food: 'grain' } },
      { step: 'games', params: { from: 0, to: 0, perDay: 2 } },
    ],
  },
  month: {
    label: 'měsíc',
    steps: [
      { step: 'games', params: { from: 29, to: 15, perDay: 3 } },
      { step: 'weeding', params: { day: 15 } },
      { step: 'garden', params: { day: 15, columns: 3, plants: GARDEN_MONTH, area: true } },
      { step: 'nest', params: { day: 15, cheapest: 3 } },
      { step: 'games', params: { from: 14, to: 1, perDay: 4 } },
      { step: 'nest', params: { day: 1, cheapest: 5 } },
      { step: 'weeding', params: { day: 1 } },
      { step: 'harvest', params: { day: 1 } },
      { step: 'feeder', params: { day: 0, food: 'berries' } },
      { step: 'games', params: { from: 0, to: 0, perDay: 3 } },
      { step: 'acorns', params: { count: 20 } },
    ],
  },
};

/** Runs a stage's steps in order (on a fresh dev user: the caller clears it first). */
export async function runStage(
  stage: Stage,
  base: Omit<StageContext, 'rng' | 'log' | 'firstDay'> & { seed?: number },
): Promise<string[]> {
  const firstDay = Math.max(0, ...stage.steps.map((c) => (c.step === 'games' ? c.params.from : 0)));
  const ctx: StageContext = { ...base, rng: seeded(base.seed ?? 1), firstDay, log: [] };
  for (const call of stage.steps) {
    const step = STEPS[call.step] as StageStep<typeof call.params>;
    await step.run(ctx, call.params);
  }
  return ctx.log;
}

/** The dev wallet's acorns (tests, the panel). */
export async function devAcorns(server: DevServer): Promise<number> {
  return (await readFile(server.store, walletKey(DEV_LOGIN), parseWallet))?.value.acorns ?? 0;
}
