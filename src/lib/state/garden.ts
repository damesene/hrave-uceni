/**
 * The garden, the feeder and the wishes in the app (accounts plan, F6b): read
 * from the wallet shown (`account.wallet`: as stored, with what waits in the
 * queue applied by the API's own code), so they follow a game at once and
 * sync across devices. Buying is `buy()` (one request), a free change
 * `changeGarden()` (with the next batch). The rules are the pure modules
 * (`#lib/garden/`, `#lib/nest/`, `#lib/economy/yard.js`).
 */
import { redirect } from '@sveltejs/kit';
import type { Word } from '#lib/content/types.js';
import { gradeSubjects } from '#lib/curriculum/index.js';
import { feederOf, gardenOf, wishesOf } from '#lib/economy/yard.js';
import { emptyGarden, plotCount, water, withPlots, type GardenState } from '#lib/garden/garden.js';
import { chooseWatering, wateringSubjects, weedCandidates } from '#lib/garden/practice.js';
import type { FeederState } from '#lib/nest/feeder.js';
import { emptyFeeder } from '#lib/nest/feeder.js';
import { emptyWishes, type WishState } from '#lib/nest/wishes.js';
import type { ItemKey } from '#lib/progress/items.js';
import type { PracticeItem } from '#lib/progress/practice.js';
import type { ProgressSubject } from '#lib/progress/summary.js';
import { routes, type Grade } from '#lib/routes.js';
import { account } from './account.svelte.js';
import { playableIn } from './practice.js';
import { gradeProgress } from './shown-progress.js';

/** The grade's garden as shown, with the plots its album stickers open. */
export function gardenShown(grade: Grade): GardenState {
  const wallet = account.wallet;
  const garden = wallet ? gardenOf(wallet, grade) : emptyGarden(grade);
  return withPlots(garden, plotCount(account.stats?.stickers ?? 0));
}

export const feederShown = (): FeederState =>
  account.wallet ? feederOf(account.wallet) : emptyFeeder();
export const wishesShown = (): WishState =>
  account.wallet ? wishesOf(account.wallet) : emptyWishes();

/**
 * The items the weeds up ask about, one each: the known items due again
 * first (`weedCandidates`), as many as there are weeds and known items.
 */
export function weedsShown(grade: Grade, words?: readonly Word[]): ItemKey[] {
  const progress = gradeProgress(grade);
  if (!progress) return [];
  const weeds = gardenShown(grade).weeds;
  return weedCandidates(progress, Date.now(), playableIn(grade, words)).slice(0, weeds);
}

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

/** The subject a weed's question is played in. */
export function weedSubject(item: ItemKey): ProgressSubject | null {
  const kind = item.slice(0, item.indexOf(':'));
  return kind === 'en' ? 'english' : kind === 'math' ? 'math' : kind === 'clock' ? 'world' : null;
}

/** A watering round, or one weed's question, and the garden as it was before it. */
export interface GardenRun {
  items: PracticeItem[];
  weed: boolean;
  before: GardenState;
}

export function startWatering(
  grade: Grade,
  subject: ProgressSubject,
  words?: readonly Word[],
): GardenRun {
  const progress = gradeProgress(grade);
  const before = gardenShown(grade);
  if (!progress) return { items: [], weed: false, before };
  const items = chooseWatering(
    progress,
    subject,
    Date.now(),
    Math.random,
    playableIn(grade, words),
  );
  return { items, weed: false, before };
}

/** One weed's question: its item as the round's only item (tier as known). */
export function startWeed(grade: Grade, item: ItemKey): GardenRun {
  return {
    items: [{ key: item, play: item, tier: 'known' }],
    weed: true,
    before: gardenShown(grade),
  };
}

/** The end of a garden round, for its done screen. */
export type GardenEnd =
  | { kind: 'water'; drops: number; waterings: number; water: number }
  | { kind: 'weed'; pulled: boolean };

/**
 * What a round did, from the garden before it: the same rules the wallet
 * runs on the round's ledger line (`tickYard`: a drop per question
 * answered, a weed pulled when its question was answered right).
 */
export function gardenEnd(run: GardenRun, result: { correct: number; total: number }): GardenEnd {
  if (run.weed)
    return { kind: 'weed', pulled: result.total > 0 && result.correct === result.total };
  const watered = water(run.before, result.total);
  return {
    kind: 'water',
    drops: result.total,
    waterings: watered.waterings,
    water: watered.state.water,
  };
}

/** The garden pages' guard: logged out, the grade; another grade than the account's, "Můj pokrok". */
export function requireGarden(grade: Grade): void {
  if (!account.loggedIn) redirect(307, routes.gradeHome(grade));
  if (!gradeProgress(grade)) redirect(307, routes.me(grade));
}

/**
 * A garden round's guard (its load): as the garden's; a weed that is not
 * up or of another subject, or a subject with nothing to water, the garden.
 */
export function requireGardenRound(
  grade: Grade,
  subject: ProgressSubject,
  weed: string | null,
  words?: readonly Word[],
): void {
  requireGarden(grade);
  if (weed !== null) {
    const up = weedsShown(grade, words).includes(weed as ItemKey);
    if (!up || weedSubject(weed as ItemKey) !== subject) redirect(307, routes.garden(grade));
    return;
  }
  if (!wateringIn(grade).includes(subject)) redirect(307, routes.garden(grade));
}
