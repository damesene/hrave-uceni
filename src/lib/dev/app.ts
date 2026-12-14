/**
 * The dev account's pieces put together (`pnpm dev` only): its storage
 * (`hrave-uceni-dev:` keys), the store and the API in the page, the clock,
 * and what the actions need of the page (load the account again, reload,
 * go home). Made by
 * `installDev` in the browser and by the tests with their own storage.
 */
import type { Store } from '../../../server/core/store.js';
import type { Category } from '#lib/content/types.js';
import type { GradeId } from '#lib/curriculum/grades.js';
import { GRADE_IDS, gradeSubjects, isGradeId } from '#lib/curriculum/index.js';
import { logIn, reloadAccount, type LoginResult } from '#lib/state/account.svelte.js';
import { mathReach } from '#lib/state/album.js';
import { storedGrade } from '#lib/state/grade.svelte.js';
import type { KeyValueStorage } from '#lib/state/storage.js';
import { devClock, type DevClock } from './clock.js';
import { DEV_PREFIX } from './marker.js';
import { devServer, type DevServer } from './api.js';
import { STAGES, runStage, type GradeWorld, type StageId } from './stages.js';
import { devStore } from './store.js';
import { DEV_LOGIN, DEV_PASSWORD, clearDevData, ensureDevUser } from './user.js';

export interface DevApp {
  storage: KeyValueStorage;
  store: Store & { keys(): string[] };
  server: DevServer;
  clock: DevClock;
  /** A grade's English units (empty without English). */
  words(grade: GradeId): Promise<Category[]>;
  /**
   * Loads the account's data again in place (`reloadAccount`: the one
   * request of an app start), so the page shows the changed data where it is.
   */
  refresh(): Promise<void>;
  /** Shows the app again from its start ("Smazat vše" only). */
  reload(): void;
  /** Goes to the start page (after logging in). */
  home(): void;
  /** The grade of the page shown (the URL's first segment), when it names one. */
  pageGrade(): string | null;
}

export interface DevAppOptions {
  storage: KeyValueStorage;
  origin: string;
  words: DevApp['words'];
  reload: () => void;
  home: () => void;
  /** Loads the account again in place; default `reloadAccount`. */
  refresh?: () => Promise<void>;
  /** Shift the page's `Date` by the dev clock (the browser only). */
  installClock?: boolean;
  /** The grade of the page shown; default none (the stored grade then). */
  pageGrade?: () => string | null;
}

export function createDevApp(options: DevAppOptions): DevApp {
  const { storage } = options;
  const clock = devClock(storage, options.installClock);
  const store = devStore(storage);
  const server = devServer({ store, storage, origin: options.origin, now: clock.now });
  return {
    storage,
    store,
    server,
    clock,
    words: options.words,
    refresh: options.refresh ?? reloadAccount,
    reload: options.reload,
    home: options.home,
    pageGrade: options.pageGrade ?? (() => null),
  };
}

/**
 * The app's current grade: the page's (a game in grade 2 is played in 2),
 * else the stored grade, else the first. An account has no grade, so the
 * dev actions take it from the app, never from user.json.
 */
export function currentGrade(app: DevApp): GradeId {
  const fromPage = app.pageGrade();
  if (fromPage !== null && isGradeId(fromPage)) return fromPage;
  return storedGrade.value ?? GRADE_IDS[0];
}

/** The grades a stage plays: the current one first, then every other grade with subjects. */
async function stageGrades(app: DevApp): Promise<GradeWorld[]> {
  const current = currentGrade(app);
  const order = [current, ...GRADE_IDS.filter((g) => g !== current)];
  const worlds: GradeWorld[] = [];
  for (const grade of order)
    if (gradeSubjects(grade).length > 0)
      worlds.push({ grade, categories: await app.words(grade), mathReach: mathReach(grade) });
  return worlds;
}

/** "Přihlásit jako Test (dev)": the dev user made if needed, then the app's own login. */
export async function devLogIn(app: DevApp): Promise<LoginResult> {
  await ensureDevUser(app.store, app.clock.now());
  return logIn(DEV_LOGIN, DEV_PASSWORD, true);
}

/** Puts the dev user's data in a stage: everything of it cleared, then the stage's steps. */
export async function applyStage(app: DevApp, id: StageId): Promise<string[]> {
  await ensureDevUser(app.store, app.clock.now());
  const grades = await stageGrades(app);
  await clearDevData(app.store);
  await app.server.startSession(DEV_LOGIN);
  return runStage(STAGES[id], { server: app.server, now: app.clock.now(), grades });
}

/** "Smazat vše": every dev key (the dev user, its data, the session, the clock); nothing of the app's. */
export function clearAllDev(storage: KeyValueStorage): void {
  for (const key of storage.keys()) if (key.startsWith(DEV_PREFIX)) storage.remove(key);
}
