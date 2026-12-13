/**
 * The dev account's pieces put together (`pnpm dev` only): its storage
 * (`hrave-uceni-dev:` keys), the store and the API in the page, the clock,
 * and what the actions need of the page (reload, go home). Made by
 * `installDev` in the browser and by the tests with their own storage.
 */
import type { Store } from '../../../server/core/store.js';
import type { Category } from '#lib/content/types.js';
import type { GradeId } from '#lib/curriculum/grades.js';
import { GRADE_IDS, isGradeId } from '#lib/curriculum/index.js';
import { logIn, type LoginResult } from '#lib/state/account.svelte.js';
import { mathReach } from '#lib/state/album.js';
import { storedGrade } from '#lib/state/grade.svelte.js';
import type { KeyValueStorage } from '#lib/state/storage.js';
import { devClock, type DevClock } from './clock.js';
import { DEV_PREFIX } from './marker.js';
import { devServer, type DevServer } from './api.js';
import { STAGES, runStage, type StageId } from './stages.js';
import { devStore } from './store.js';
import { DEV_LOGIN, DEV_PASSWORD, clearDevData, ensureDevUser } from './user.js';

export interface DevApp {
  storage: KeyValueStorage;
  store: Store & { keys(): string[] };
  server: DevServer;
  clock: DevClock;
  /** A grade's English units (empty without English). */
  words(grade: GradeId): Promise<Category[]>;
  /** Shows the app again from its start (the data changed under it). */
  reload(): void;
  /** Goes to the start page (after logging in). */
  home(): void;
}

export interface DevAppOptions {
  storage: KeyValueStorage;
  origin: string;
  words: DevApp['words'];
  reload: () => void;
  home: () => void;
  /** Shift the page's `Date` by the dev clock (the browser only). */
  installClock?: boolean;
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
    reload: options.reload,
    home: options.home,
  };
}

/** The grade a new dev user gets: the one chosen in the app, else the first. */
function chosenGrade(): GradeId {
  return storedGrade.value ?? GRADE_IDS[0];
}

/** The dev user's grade (made in the chosen grade on first use). */
async function userGrade(app: DevApp): Promise<GradeId> {
  const user = await ensureDevUser(app.store, chosenGrade(), app.clock.now());
  return isGradeId(user.grade) ? user.grade : chosenGrade();
}

/** "Přihlásit jako Test (dev)": the dev user made if needed, then the app's own login. */
export async function devLogIn(app: DevApp): Promise<LoginResult> {
  await userGrade(app);
  return logIn(DEV_LOGIN, DEV_PASSWORD, true);
}

/** Puts the dev user's data in a stage: everything of it cleared, then the stage's steps. */
export async function applyStage(app: DevApp, id: StageId): Promise<string[]> {
  const grade = await userGrade(app);
  await clearDevData(app.store);
  await app.server.startSession(DEV_LOGIN);
  return runStage(STAGES[id], {
    server: app.server,
    now: app.clock.now(),
    grade,
    categories: await app.words(grade),
    mathReach: mathReach(grade),
  });
}

/** "Smazat vše": every dev key (the dev user, its data, the session, the clock); nothing of the app's. */
export function clearAllDev(storage: KeyValueStorage): void {
  for (const key of storage.keys()) if (key.startsWith(DEV_PREFIX)) storage.remove(key);
}
