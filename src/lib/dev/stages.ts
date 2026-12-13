/**
 * Stage presets of the dev account (`pnpm dev` only): `start`, `týden`,
 * `měsíc`, each a list of small steps run in order on a fresh dev user.
 * Every step goes through the real API in the page (`DevServer.request`,
 * with the time of the day it plays), so history, progress, acorns, the
 * garden, the feeder and the wishes come from the same code as real play.
 *
 * Extending: a new feature adds a step to `STEPS` (id, label, `run(ctx,
 * params)`) and a line in the stages that should have it.
 */
import { readFile, updateFile } from '../../../server/core/store.js';
import type { Category } from '#lib/content/types.js';
import type { GradeId } from '#lib/curriculum/grades.js';
import { deviceOffset } from '#lib/economy/days.js';
import { emptyWallet, parseWallet, walletKey } from '#lib/economy/wallet.js';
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

/** Times of `count` games on the day `daysAgo` before today: the afternoon, or up to now today. */
function gameTimes(now: number, daysAgo: number, count: number): number[] {
  const day = new Date(now - daysAgo * DAY_MS);
  day.setHours(18, 0, 0, 0);
  const end = daysAgo === 0 ? now - 5 * MINUTE : day.getTime();
  return Array.from({ length: count }, (_, i) => end - (count - i) * 20 * MINUTE);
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
  if (day === 0) return ctx.now - 90 * MINUTE;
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
        times.at(-1)! + 3 * MINUTE,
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

const garden: StageStep<{ day: number; seeds: string[] }> = {
  id: 'garden',
  label: 'Zasadit',
  async run(ctx, { day, seeds }) {
    let plot = 0;
    for (const seed of seeds)
      if (await shop(ctx, 'seed', { seed, plot }, afterGames(ctx, day))) plot++;
    ctx.log.push(`${plot} rostlin`);
  },
};

const feeder: StageStep<{ day: number; food: string }> = {
  id: 'feeder',
  label: 'Krmítko',
  async run(ctx, { day, food }) {
    if (await shop(ctx, 'feeder', { food }, afterGames(ctx, day))) ctx.log.push(`krmítko: ${food}`);
  },
};

const nest: StageStep<{ day: number; cheapest: number }> = {
  id: 'nest',
  label: 'Věci do hnízda',
  async run(ctx, { day, cheapest }) {
    const wallet = await readFile(ctx.server.store, walletKey(DEV_LOGIN), parseWallet);
    const owned = new Set(wallet?.value.nest.owned ?? []);
    const items = ITEMS.filter(
      (i) =>
        !owned.has(i.id) &&
        !i.starter &&
        i.unlock.kind === 'none' &&
        !i.requires &&
        i.category !== 'food',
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
export const STEPS = { games, acorns, garden, feeder, nest } as const;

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
      { step: 'games', params: { from: 6, to: 3, perDay: 3 } },
      { step: 'garden', params: { day: 3, seeds: ['daisy', 'tulip', 'daisy'] } },
      { step: 'nest', params: { day: 3, cheapest: 1 } },
      { step: 'games', params: { from: 2, to: 1, perDay: 3 } },
      { step: 'feeder', params: { day: 0, food: 'acorns' } },
      // After the feeder: today's games bring the visitor.
      { step: 'games', params: { from: 0, to: 0, perDay: 2 } },
    ],
  },
  month: {
    label: 'měsíc',
    steps: [
      { step: 'games', params: { from: 29, to: 15, perDay: 3 } },
      { step: 'garden', params: { day: 15, seeds: ['daisy', 'tulip', 'daisy', 'tulip'] } },
      { step: 'nest', params: { day: 15, cheapest: 3 } },
      { step: 'games', params: { from: 14, to: 1, perDay: 4 } },
      { step: 'nest', params: { day: 1, cheapest: 5 } },
      { step: 'feeder', params: { day: 0, food: 'seeds' } },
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
