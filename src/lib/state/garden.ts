/**
 * The garden, the feeder and the wishes in the app (accounts plan, F6b): read
 * from the wallet shown (`account.wallet`: as stored, with what waits in the
 * queue applied by the API's own code), so they follow a game at once and
 * sync across devices. Buying is `buy()` (one request), a free change
 * `changeGarden()` (with the next batch). The rules are the pure modules
 * (`#lib/garden/`, `#lib/nest/`, `#lib/economy/yard.js`).
 */
import { redirect } from '@sveltejs/kit';
import type { Category, Word } from '#lib/content/types.js';
import { GRADE_IDS, gradeSubjects } from '#lib/curriculum/index.js';
import { AREA_TERMS, GARDEN } from '#lib/economy/numbers.js';
import { feederOf, gardenOf, wishesOf } from '#lib/economy/yard.js';
import {
  emptyGarden,
  openAreas,
  water,
  type AreaState,
  type GardenState,
} from '#lib/garden/garden.js';
import { AREAS, areaOfGrade, isAreaId, type Area } from '#lib/garden/seeds.js';
import {
  albumUnlocked,
  albumUnlockText,
  nextColumn,
  type GradeAlbum,
} from '#lib/garden/unlocks.js';
import { isEarned } from '#lib/progress/album.js';
import { chooseWatering, wateringSubjects, weedCandidates } from '#lib/garden/practice.js';
import type { FeederState } from '#lib/nest/feeder.js';
import { emptyFeeder } from '#lib/nest/feeder.js';
import { emptyWishes, type WishState } from '#lib/nest/wishes.js';
import type { ItemKey } from '#lib/progress/items.js';
import type { PracticeItem } from '#lib/progress/practice.js';
import type { ProgressSubject } from '#lib/progress/summary.js';
import { routes, type Grade } from '#lib/routes.js';
import { account } from './account.svelte.js';
import { gradeAlbum } from './album.js';
import { playableIn } from './practice.js';
import { gradeProgress } from './shown-progress.js';

/** The account's garden as shown (one for every grade: an area per grade). */
export function gardenShown(): GardenState {
  const wallet = account.wallet;
  return wallet ? gardenOf(wallet) : emptyGarden();
}

/**
 * A grade's album counted for the garden's unlocks: stickers reached and
 * pages with every sticker reached, from the progress shown and the grade's
 * content (no request).
 */
export function gradeAlbumCount(grade: Grade, categories: readonly Category[]): GradeAlbum {
  const pages = gradeAlbum(grade, categories) ?? [];
  return {
    stickers: pages.reduce((n, p) => n + p.stickers.filter(isEarned).length, 0),
    pages: pages.filter((p) => p.stickers.length > 0 && p.stickers.every(isEarned)).length,
  };
}

/** The album of every grade with content, for `buy` (the browser checks the garden's unlocks). */
export function albumsOf(categories: Partial<Record<string, readonly Category[]>>) {
  return (grade: string): GradeAlbum =>
    (GRADE_IDS as readonly string[]).includes(grade)
      ? gradeAlbumCount(grade as Grade, categories[grade] ?? [])
      : { stickers: 0, pages: 0 };
}

/** How the next column of an open area stands. */
export type ColumnOffer =
  | { kind: 'max' }
  | { kind: 'locked'; number: number; price: number; text: string }
  | { kind: 'buy'; number: number; price: number };

/** An area as the garden page shows it: open with its bed, or one to open. */
export interface AreaView {
  id: string;
  /** The area's data; undefined for an area the data no longer has (it stays). */
  area: Area | undefined;
  open: AreaState | null;
  /** The next column (open areas). */
  column: ColumnOffer;
  /** An area not open yet: locked by its grade's album, or for sale. */
  offer: { kind: 'locked'; text: string } | { kind: 'buy'; price: number } | null;
}

/**
 * The garden page's areas, in data order: every open area with its next
 * column, then the areas of the grades the app has that are not open yet
 * (grades 3 and 4 have no content yet: their areas wait as data). Before any
 * area is open (no game yet), none: the first opens with the first game.
 */
export function areaViews(garden: GardenState, album: (grade: string) => GradeAlbum): AreaView[] {
  const open = openAreas(garden);
  const views: AreaView[] = open.map((id) => {
    const state = garden.areas[id]!;
    const area = isAreaId(id) ? AREAS[id] : undefined;
    const next = nextColumn(state.columns);
    let column: ColumnOffer = { kind: 'max' };
    if (next && area) {
      const ok = albumUnlocked(next.unlock, album(area.grade));
      column = ok
        ? { kind: 'buy', number: next.number, price: next.price }
        : {
            kind: 'locked',
            number: next.number,
            price: next.price,
            text: albumUnlockText(next.unlock, area.grade),
          };
    }
    return { id, area, open: state, column, offer: null };
  });
  if (open.length === 0) return views;
  for (const grade of GRADE_IDS) {
    const id = areaOfGrade(grade);
    if (!id || open.includes(id)) continue;
    const ok = albumUnlocked(AREA_TERMS.unlock, album(grade));
    views.push({
      id,
      area: AREAS[id],
      open: null,
      column: { kind: 'max' },
      offer: ok
        ? { kind: 'buy', price: AREA_TERMS.price }
        : { kind: 'locked', text: albumUnlockText(AREA_TERMS.unlock, grade) },
    });
  }
  return views;
}

/** Rows of every bed (for the page's grid). */
export const BED_ROWS = GARDEN.rows;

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
  const weeds = gardenShown().weeds;
  return weedCandidates(progress, Date.now(), playableIn(grade, words)).slice(0, weeds);
}

/** The subjects of the grade a watering round can be played in. */
export function wateringIn(grade: Grade, words?: readonly Word[]): ProgressSubject[] {
  const progress = gradeProgress(grade);
  if (!progress) return [];
  return wateringSubjects(
    progress,
    gradeSubjects(grade).map((s) => s.id),
    playableIn(grade, words),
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
  const before = gardenShown();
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
    before: gardenShown(),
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

/** The garden pages' guard: logged out, the grade. */
export function requireGarden(grade: Grade): void {
  if (!account.loggedIn) redirect(307, routes.gradeHome(grade));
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
  if (!wateringIn(grade, words).includes(subject)) redirect(307, routes.garden(grade));
}
