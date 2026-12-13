/**
 * The garden, the feeder, the wishes and the sets in the app (accounts plan,
 * F6b): each opened from its slice (`#lib/garden/store.js`), synced with the
 * games in the progress shown (`account.shown`, so no request) and saved
 * again. Only logged in: every game-driven part reads the games the account
 * recorded. The rules are the pure modules (`#lib/garden/`, `#lib/nest/`).
 */
import { redirect } from '@sveltejs/kit';
import type { Category, Word } from '#lib/content/types.js';
import { gradeSubjects } from '#lib/curriculum/index.js';
import {
  answerWeed,
  markOwnGames,
  plotCount,
  syncGarden,
  water,
  withPlots,
  type GardenState,
} from '#lib/garden/garden.js';
import type { GameTick } from '#lib/garden/games.js';
import { chooseWatering, wateringSubjects, weedCandidates } from '#lib/garden/practice.js';
import { feederStore, gardenStore, setsStore, wishesStore } from '#lib/garden/store.js';
import type { NestStats } from '#lib/nest/catalogue.js';
import { syncFeeder, type FeederState, type VisitorId } from '#lib/nest/feeder.js';
import { syncSets, type ItemSet, type SetsState } from '#lib/nest/sets.js';
import { syncWishes, type Wish, type WishState } from '#lib/nest/wishes.js';
import type { ProgressFile } from '#lib/progress/files.js';
import type { ItemKey } from '#lib/progress/items.js';
import type { PracticeItem } from '#lib/progress/practice.js';
import { subjectCounts, type ProgressSubject } from '#lib/progress/summary.js';
import { routes, type Grade } from '#lib/routes.js';
import { account } from './account.svelte.js';
import { gradeAlbum } from './album.js';
import { playableIn } from './practice.js';
import { gradeProgress } from './shown-progress.js';

/** The games the account recorded (its grade's progress), in order. */
function accountGames(): GameTick[] {
  return (account.shown?.recent ?? []).map((g) => ({ id: g.id, at: g.at }));
}

const gradeGames = (grade: Grade): GameTick[] =>
  (gradeProgress(grade)?.recent ?? []).map((g) => ({ id: g.id, at: g.at }));

/** What unlocks the rarer seeds and foods: words and facts known, games in the last days. */
export function learnStats(progress: ProgressFile | null, now: number): NestStats {
  if (!progress) return { knownWords: 0, knownFacts: 0, games: 0 };
  const counts = subjectCounts(progress, now);
  return {
    knownWords: counts.english.known,
    knownFacts: counts.math.known,
    games: progress.recent?.length ?? 0,
  };
}

/** Album pages with every sticker reached (each opens 6 more plots). */
export function completedPages(grade: Grade, categories: readonly Category[]): number {
  return (gradeAlbum(grade, categories) ?? []).filter((p) => p.total > 0 && p.earned >= p.total)
    .length;
}

/**
 * Whether the progress was loaded from the API on this device: until then
 * (an app start's first request) the games are not known, and counting them
 * would count them later twice or never. The pages sync once it is ready.
 */
export const progressReady = (): boolean => account.progress !== null;

/** The grade's garden as stored, with the plots the album opens; nothing counted or saved. */
export function peekGarden(grade: Grade, categories: readonly Category[]): GardenState {
  return withPlots(gardenStore(grade).load(), plotCount(completedPages(grade, categories)));
}

export interface GardenView {
  state: GardenState;
  /** Games counted now (rain), weeds and fruit that came with them. */
  rain: number;
  newWeeds: number;
  newFruit: number;
}

/** Opens the grade's garden: plots for the album, the games since the last visit counted. */
export function openGarden(
  grade: Grade,
  categories: readonly Category[],
  words: readonly Word[],
  now: number,
): GardenView {
  const store = gardenStore(grade);
  const progress = gradeProgress(grade);
  const opened = peekGarden(grade, categories);
  if (!progressReady()) return { state: opened, rain: 0, newWeeds: 0, newFruit: 0 };
  const synced = syncGarden(
    opened,
    gradeGames(grade),
    progress ? weedCandidates(progress, now, playableIn(grade, words)) : [],
  );
  store.save(synced.state);
  return synced;
}

export const saveGarden = (grade: Grade, state: GardenState): void =>
  gardenStore(grade).save(state);

/** The subjects of the grade a watering round can be played in. */
export function wateringIn(grade: Grade): ProgressSubject[] {
  const progress = gradeProgress(grade);
  if (!progress) return [];
  return wateringSubjects(
    progress,
    gradeSubjects(grade).map((s) => s.id),
    playableIn(grade),
  );
}

/** A watering round, or a weed's question, and the games listed before it (to tell its own). */
export interface GardenRun {
  items: PracticeItem[];
  /** The weed answered, for a weed's round. */
  weed?: string;
  before: string[];
}

export function startWatering(
  grade: Grade,
  subject: ProgressSubject,
  words?: readonly Word[],
): GardenRun {
  const progress = gradeProgress(grade);
  const before = gradeGames(grade).map((g) => g.id);
  if (!progress) return { items: [], before };
  return {
    items: chooseWatering(progress, subject, Date.now(), Math.random, playableIn(grade, words)),
    before,
  };
}

/** One weed's question: its item as the round's only item (tier as known). */
export function startWeed(grade: Grade, weedId: string): GardenRun | null {
  const weed = gardenStore(grade)
    .load()
    .weeds.find((w) => w.id === weedId);
  if (!weed || !gradeProgress(grade)) return null;
  const item: PracticeItem = { key: weed.item, play: weed.item, tier: 'known' };
  return { items: [item], weed: weed.id, before: gradeGames(grade).map((g) => g.id) };
}

/** The subject a weed's question is played in. */
export function weedSubject(item: ItemKey): ProgressSubject | null {
  const kind = item.slice(0, item.indexOf(':'));
  return kind === 'en' ? 'english' : kind === 'math' ? 'math' : kind === 'clock' ? 'world' : null;
}

/** The end of a garden round: what happened, for its done screen. */
export type GardenEnd =
  | { kind: 'water'; drops: number; waterings: number; water: number }
  | { kind: 'weed'; pulled: boolean };

/**
 * A round ended (the game has recorded itself, so the progress shown lists
 * it): its games are the garden's own (never rain), and its answers water
 * the garden or pull the weed.
 */
export function finishGardenRun(
  grade: Grade,
  run: GardenRun,
  result: { correct: number; total: number },
): GardenEnd {
  const store = gardenStore(grade);
  const before = new Set(run.before);
  const own = gradeGames(grade)
    .map((g) => g.id)
    .filter((id) => !before.has(id));
  let state = markOwnGames(store.load(), own);
  if (run.weed) {
    const pulled = result.total > 0 && result.correct === result.total;
    state = answerWeed(state, run.weed, pulled);
    store.save(state);
    return { kind: 'weed', pulled };
  }
  const watered = water(state, result.total);
  store.save(watered.state);
  return {
    kind: 'water',
    drops: result.total,
    waterings: watered.waterings,
    water: watered.state.water,
  };
}

// ---------------------------------------------------------------- feeder, wishes, sets

export interface NestYard {
  feeder: FeederState;
  wishes: WishState;
  sets: SetsState;
  /** What came since the last visit. */
  arrived: VisitorId | null;
  firstVisit: boolean;
  opened: Wish | null;
  completed: ItemSet[];
}

/** Opens the feeder, the wishes and the sets: the games since the last visit counted. */
export function openYard(owned: readonly string[], now: number): NestYard {
  const games = accountGames();
  const fs = feederStore();
  const ws = wishesStore();
  const ss = setsStore();
  if (!progressReady()) {
    const sets = syncSets(ss.load(), owned);
    ss.save(sets.state);
    return {
      feeder: fs.load(),
      wishes: ws.load(),
      sets: sets.state,
      arrived: null,
      firstVisit: false,
      opened: null,
      completed: sets.completed,
    };
  }
  const feeder = syncFeeder(fs.load(), games, now);
  const wishes = syncWishes(ws.load(), games, now);
  const sets = syncSets(ss.load(), owned);
  fs.save(feeder.state);
  ws.save(wishes.state);
  ss.save(sets.state);
  return {
    feeder: feeder.state,
    wishes: wishes.state,
    sets: sets.state,
    arrived: feeder.arrived,
    firstVisit: feeder.first,
    opened: wishes.opened,
    completed: sets.completed,
  };
}

export const saveFeeder = (state: FeederState): void => feederStore().save(state);
export const saveWishes = (state: WishState): void => wishesStore().save(state);

/** The nest's album pages' sources, as stored (no sync: the album only shows). */
export function yardAsStored() {
  return { feeder: feederStore().load(), wishes: wishesStore().load(), sets: setsStore().load() };
}

/**
 * A garden round's guard (its load): logged out, the grade; another grade
 * than the account's, "Můj pokrok"; a weed that is gone or of another
 * subject, or a subject with nothing to water, the garden.
 */
export function requireGardenRound(
  grade: Grade,
  subject: ProgressSubject,
  weed: string | null,
): void {
  if (!account.loggedIn) redirect(307, routes.gradeHome(grade));
  if (!gradeProgress(grade)) redirect(307, routes.me(grade));
  if (weed) {
    const found = gardenStore(grade)
      .load()
      .weeds.find((w) => w.id === weed);
    if (!found || weedSubject(found.item) !== subject) redirect(307, routes.garden(grade));
    return;
  }
  if (!wateringIn(grade).includes(subject)) redirect(307, routes.garden(grade));
}

/** The garden pages' guard: logged out, the grade; another grade, "Můj pokrok". */
export function requireGarden(grade: Grade): void {
  if (!account.loggedIn) redirect(307, routes.gradeHome(grade));
  if (!gradeProgress(grade)) redirect(307, routes.me(grade));
}
