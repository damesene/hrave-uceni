// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { validateCategories } from '#lib/content/validate.js';
import { gradeContent } from '#lib/curriculum/index.js';
import type { GradeId } from '#lib/curriculum/grades.js';
import { animalsOf, gardenOf, thingsOf, wishesOf } from '#lib/economy/yard.js';
import { parseWallet, walletKey } from '#lib/economy/wallet.js';
import {
  historyIndexKey,
  parseHistory,
  parseIndex,
  parseProgress,
  progressKey,
  historyKey,
} from '#lib/progress/files.js';
import { account, API, logOut } from '#lib/state/account.svelte.js';
import { setApiTransport } from '#lib/state/api-transport.js';
import { createStorage } from '#lib/state/storage.js';
import { ACTIONS, DEV_GROUPS } from './actions.js';
import { applyStage, clearAllDev, createDevApp, devLogIn, type DevApp } from './app.js';
import { randomId } from '#lib/progress/batch.js';
import { DEV_PREFIX } from './marker.js';
import { gameSpecs, playGame, seeded } from './play.js';
import { STAGES, STAGE_IDS, STEPS, devAcorns, gameTimes } from './stages.js';
import { DEV_LOGIN } from './user.js';

const ORIGIN = 'http://localhost:5173';
const root = join(import.meta.dirname, '..', '..', '..');

async function words(grade: GradeId) {
  const path = gradeContent(grade, 'english', 'words');
  return validateCategories(JSON.parse(readFileSync(join(root, 'static', path), 'utf8')));
}

let app: DevApp;
let reloads = 0;
let homes = 0;
let shownGrade: string | null = null;

beforeEach(() => {
  localStorage.clear();
  reloads = 0;
  homes = 0;
  shownGrade = null;
  app = createDevApp({
    storage: createStorage(() => globalThis.localStorage),
    origin: ORIGIN,
    words,
    reload: () => reloads++,
    home: () => homes++,
    pageGrade: () => shownGrade,
  });
  setApiTransport(app.server.transport);
});

afterEach(async () => {
  if (account.loggedIn) await logOut();
  setApiTransport(null);
});

const json = async <T>(key: string, parse: (v: unknown) => T | null): Promise<T | null> => {
  const stored = await app.store.read(key);
  return stored ? parse(JSON.parse(stored.text)) : null;
};

describe('the dev login', () => {
  it('makes the user on first use and logs in through the app, all in the page', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    expect(await devLogIn(app)).toBe('ok');
    expect(account.profile?.login).toBe(DEV_LOGIN);
    expect(app.server.hasSession).toBe(true);
    // The progress request after the login answers from the dev API too.
    await vi.waitFor(() => expect(account.walletLoaded).toBe(true));
    expect(fetchSpy).not.toHaveBeenCalled();
    // A second login finds the user.
    await logOut();
    expect(app.server.hasSession).toBe(false);
    expect(await devLogIn(app)).toBe('ok');
  });

  it('the panel action goes home after logging in', async () => {
    await ACTIONS.find((a) => a.id === 'login')!.run(app);
    expect(homes).toBe(1);
  });
});

describe('stages', () => {
  it('week: known and hard items, acorns, a garden, a tamed friend and its wish', async () => {
    await applyStage(app, 'week');
    const progress = await json(progressKey(DEV_LOGIN), parseProgress);
    expect(progress).not.toBeNull();
    const levels = Object.values(progress!.items).map((i) => i.l);
    expect(levels.filter((l) => l === 4).length).toBeGreaterThan(5);
    expect(levels.filter((l) => l === 1).length).toBeGreaterThan(0);
    // History on the days played, read by the real parsers.
    const index = await json(historyIndexKey(DEV_LOGIN), parseIndex);
    expect(index!.days.length).toBeGreaterThanOrEqual(6);
    for (const day of index!.days)
      expect(await json(historyKey(DEV_LOGIN, day), parseHistory)).not.toBeNull();
    const wallet = await json(walletKey(DEV_LOGIN), parseWallet);
    expect(wallet!.acorns).toBeGreaterThan(0);
    // The garden: the first area (Záhonek), a second column, a bush (its flower picked whole);
    // Louka's oats grew the grain the sparrow was fed (food is only grown).
    const garden = gardenOf(wallet!);
    expect(garden.areas.flowerbed).toMatchObject({ columns: 2 });
    expect(garden.areas.flowerbed!.plants.map((p) => p.seed)).toEqual(['currant']);
    expect(garden.areas.meadow).toBeDefined();
    expect(animalsOf(wallet!).visits).toMatchObject({ sparrow: 3 });
    expect(thingsOf(wallet!).built).toEqual([]);
    expect(wishesOf(wallet!).open).not.toBeNull();
    // An account plays every grade: the current one most, the other too.
    expect(Object.keys(progress!.best).toSorted()).toEqual(['1', '2']);
    const grades = progress!.recent!.map((g) => g.gr);
    expect(grades.filter((g) => g === '1').length).toBeGreaterThan(
      grades.filter((g) => g === '2').length,
    );
  });

  it('plays mostly in the grade shown; the garden is the Záhonek in grade 2 too', async () => {
    shownGrade = '2';
    await applyStage(app, 'week');
    const progress = await json(progressKey(DEV_LOGIN), parseProgress);
    const grades = progress!.recent!.map((g) => g.gr);
    expect(grades.filter((g) => g === '2').length).toBeGreaterThan(
      grades.filter((g) => g === '1').length,
    );
    // The first game opens the Záhonek in any grade; the stage widens and sows the area open.
    const garden = gardenOf((await json(walletKey(DEV_LOGIN), parseWallet))!);
    // Louka after it, for the sparrow's oats.
    expect(Object.keys(garden.areas)).toEqual(['flowerbed', 'meadow']);
    expect(garden.areas.flowerbed).toMatchObject({ columns: 2 });
    expect(garden.areas.flowerbed!.plants.map((p) => p.seed)).toEqual(['currant']);
  });

  it('month has more than a week; start is one day', async () => {
    await applyStage(app, 'month');
    const month = await json(progressKey(DEV_LOGIN), parseProgress);
    // Four columns with a tree (2 × 2), the other grade's area, a harvest in the basket.
    const garden = gardenOf((await json(walletKey(DEV_LOGIN), parseWallet))!);
    expect(garden.areas.flowerbed).toMatchObject({ columns: 4 });
    expect(garden.areas.flowerbed!.plants.map((p) => p.seed)).toContain('apple');
    expect(garden.areas.meadow).toBeDefined();
    expect(Object.values(garden.basket).some((n) => n > 0)).toBe(true);
    await applyStage(app, 'start');
    const start = await json(progressKey(DEV_LOGIN), parseProgress);
    expect(Object.keys(month!.items).length).toBeGreaterThan(Object.keys(start!.items).length);
    expect((await json(historyIndexKey(DEV_LOGIN), parseIndex))!.days).toHaveLength(1);
  });

  it("today's games stay on today just after midnight, in order", () => {
    const midnight = new Date(2026, 11, 14).getTime();
    const utcMidnight = Date.UTC(2026, 11, 14);
    for (const now of [midnight + 60_000, utcMidnight + 60_000, midnight + 15 * 3_600_000]) {
      const times = gameTimes(now, 0, 3);
      const dayStart = Math.max(now - (now % 86_400_000), new Date(now).setHours(0, 0, 0, 0));
      for (const t of times) expect(t).toBeGreaterThanOrEqual(dayStart);
      expect(times.at(-1)!).toBeLessThan(now);
      expect([...times].sort((a, b) => a - b)).toEqual(times);
    }
  });

  it('every stage uses registered steps', () => {
    for (const id of STAGE_IDS)
      for (const call of STAGES[id].steps) expect(Object.keys(STEPS)).toContain(call.step);
  });
});

describe('actions', () => {
  it('have unique ids in known groups', () => {
    expect(new Set(ACTIONS.map((a) => a.id)).size).toBe(ACTIONS.length);
    for (const a of ACTIONS) expect(DEV_GROUPS).toContain(a.group);
  });

  it('acorns, a game and the next day, each loaded in place without a page reload', async () => {
    await devLogIn(app);
    await vi.waitFor(() => expect(account.walletLoaded).toBe(true));
    const run = (id: string) => ACTIONS.find((a) => a.id === id)!.run(app);
    await run('acorns-10');
    expect(await devAcorns(app.server)).toBe(10);
    // The account's cache took the new wallet: what the page shows follows at once.
    expect(account.wallet?.acorns).toBe(10);
    await run('play-one');
    expect((await json(progressKey(DEV_LOGIN), parseProgress))!.recent).toHaveLength(1);
    // "+1 hra" plays in the page's grade, not one from user.json (it has none).
    shownGrade = '2';
    await run('play-one');
    const recent = (await json(progressKey(DEV_LOGIN), parseProgress))!.recent!;
    expect(recent.map((g) => g.gr)).toEqual(['1', '2']);
    expect(account.stats?.games).toBe(2);
    const before = app.clock.now();
    await run('next-day');
    expect(app.clock.days).toBe(1);
    expect(app.clock.now() - before).toBeGreaterThanOrEqual(86_400_000);
    expect(reloads).toBe(0);
  });

  it('the stages and "🌱 Vyrůst" load the account in place; only "Smazat vše" reloads', async () => {
    await devLogIn(app);
    await vi.waitFor(() => expect(account.walletLoaded).toBe(true));
    const run = (id: string) => ACTIONS.find((a) => a.id === id)!.run(app);
    await run('stage-week');
    expect(account.wallet?.acorns).toBe(await devAcorns(app.server));
    expect(Object.keys(account.wallet!.parts ?? {})).toContain('garden');
    await run('grow');
    expect(reloads).toBe(0);
    expect(homes).toBe(0);
    await run('clear');
    expect(reloads).toBe(1);
  });

  it('"🌱 Vyrůst" fills the can and pours it: every growing plant a drop', async () => {
    await devLogIn(app);
    const run = (id: string) => ACTIONS.find((a) => a.id === id)!.run(app);
    await run('acorns-50');
    await run('play-one');
    const at = app.clock.now();
    const res = await app.server.request(
      API.shop,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          id: randomId(),
          kind: 'seed',
          seed: 'lettuce',
          area: 'flowerbed',
          col: 0,
          row: 0,
          grade: '1',
          tz: 0,
        }),
      },
      at,
    );
    expect(res.status).toBe(200);
    const growth = async () =>
      gardenOf((await json(walletKey(DEV_LOGIN), parseWallet))!).areas.flowerbed!.plants[0].growth;
    const before = await growth();
    await run('grow');
    expect(await growth()).toBe(before + 1);
  });

  it('"Smazat vše" removes only dev keys', async () => {
    await devLogIn(app);
    localStorage.setItem('hrave-uceni:grade', '1');
    await ACTIONS.find((a) => a.id === 'clear')!.run(app);
    expect(Object.keys(localStorage).filter((k) => k.startsWith(DEV_PREFIX))).toEqual([]);
    expect(localStorage.getItem('hrave-uceni:grade')).toBe('1');
    clearAllDev(app.storage);
  });
});

describe('games as if played', () => {
  it('every game of every grade makes a batch game the API takes', async () => {
    const { parseBatch } = await import('#lib/progress/batch.js');
    for (const grade of ['1', '2'] as const) {
      const world = { grade, categories: await words(grade), units: 3, mathReach: 100, days: 9 };
      const rng = seeded(7);
      const now = Date.now();
      const games = gameSpecs(world).map((spec) => playGame(world, spec, now - 60_000, rng));
      expect(games.length).toBeGreaterThan(5);
      expect(parseBatch({ version: 1, id: 'dev-batch-1', games }, now)?.games).toEqual(games);
    }
  });
});
