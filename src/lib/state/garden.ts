/**
 * The garden, the animals and the wishes in the app (accounts plan, F6b): read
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
import { animalsOf, gardenOf, thingsOf, wishesOf } from '#lib/economy/yard.js';
import {
  emptyGarden,
  openAreas,
  type AreaState,
  cellKey,
  parseCellKey,
  type GardenState,
  type WeedSpot,
} from '#lib/garden/garden.js';
import {
  AREAS,
  FIRST_AREA,
  areaOfGrade,
  columnAlbumGrade,
  isAreaId,
  type Area,
  type AreaId,
} from '#lib/garden/seeds.js';
import {
  albumUnlocked,
  albumUnlockText,
  nextColumn,
  type GradeAlbum,
} from '#lib/garden/unlocks.js';
import { isEarned } from '#lib/progress/album.js';
import {
  chooseMixedWatering,
  wateringSubjects,
  weedItems,
  type WateringItem,
} from '#lib/garden/practice.js';
import { emptyAnimals, type AnimalsState } from '#lib/nest/animals.js';
import { unlocked, unlockText, type NestStats } from '#lib/nest/catalogue.js';
import { emptyWishes, type WishState } from '#lib/nest/wishes.js';
import type { ItemKey } from '#lib/progress/items.js';
import type { PracticeItem } from '#lib/progress/practice.js';
import type { ProgressSubject } from '#lib/progress/summary.js';
import { routes, type Grade } from '#lib/routes.js';
import { placeOfArea, worldAreas } from '#lib/world/places.js';
import {
  emptyThings,
  isBuilt,
  THING_IDS,
  THINGS,
  type Thing,
  type ThingId,
  type ThingsState,
} from '#lib/world/things.js';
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
 * (grades 3 and 4 have no content yet: their areas wait as data). The first
 * area (Záhonek) not open yet opens with the first game in any grade (owner,
 * 2026-12-14); its columns count the album of the page's `grade`, any other
 * area's its own grade's (`columnAlbumGrade`, as the `column` purchase).
 */
export function areaViews(
  garden: GardenState,
  album: (grade: string) => GradeAlbum,
  grade: string,
): AreaView[] {
  const open = openAreas(garden);
  const views: AreaView[] = open.map((id) => {
    const state = garden.areas[id]!;
    const area = isAreaId(id) ? AREAS[id] : undefined;
    const next = nextColumn(state.columns);
    let column: ColumnOffer = { kind: 'max' };
    if (next && area) {
      const by = columnAlbumGrade(area.id, grade);
      const ok = albumUnlocked(next.unlock, album(by));
      column = ok
        ? { kind: 'buy', number: next.number, price: next.price }
        : {
            kind: 'locked',
            number: next.number,
            price: next.price,
            text: albumUnlockText(next.unlock, by),
          };
    }
    return { id, area, open: state, column, offer: null };
  });
  for (const g of GRADE_IDS) {
    const id = areaOfGrade(g);
    if (!id || open.includes(id)) continue;
    const ok = albumUnlocked(AREA_TERMS.unlock, album(g));
    views.push({
      id,
      area: AREAS[id],
      open: null,
      column: { kind: 'max' },
      offer:
        id === FIRST_AREA
          ? { kind: 'locked', text: `Zahraj si první hru a otevře se ti ${AREAS[id].name}.` }
          : ok
            ? { kind: 'buy', price: AREA_TERMS.price }
            : { kind: 'locked', text: albumUnlockText(AREA_TERMS.unlock, g) },
    });
  }
  return views;
}

/**
 * The area a grade's world starts at and a watering round ends at: the
 * grade's own area when it is open, else the first open area, else the first
 * area (Záhonek, which the first game opens).
 */
export function homeArea(garden: GardenState, grade: string): AreaId {
  const own = areaOfGrade(grade);
  if (own && garden.areas[own] && placeOfArea(own)) return own;
  return worldAreas(garden)[0] ?? FIRST_AREA;
}

/** What is built in the world as shown (the bird feeder stands besides, free). */
export function thingsShown(): ThingsState {
  const wallet = account.wallet;
  return wallet ? thingsOf(wallet) : emptyThings();
}

/** A thing of the world as the page shows it: built, locked (why, in child words) or to build. */
export interface ThingView {
  id: ThingId;
  thing: Thing;
  offer: { kind: 'open' } | { kind: 'locked'; text: string } | { kind: 'buy'; price: number };
}

/**
 * Every thing of the world with how it stands (owner, 2026-12-14): built;
 * locked by an area not open yet (the beehive: Louka) or by its unlock; or
 * to build for its price. Whether the balance reaches the price is the
 * page's (`short`).
 */
export function thingViews(
  things: ThingsState,
  garden: GardenState,
  stats: NestStats,
): ThingView[] {
  return THING_IDS.map((id) => {
    const thing = THINGS[id];
    if (isBuilt(things, id)) return { id, thing, offer: { kind: 'open' } };
    if (thing.needs && !garden.areas[thing.needs])
      return {
        id,
        thing,
        offer: {
          kind: 'locked',
          text: `${thing.name} půjde postavit, až otevřeš ${AREAS[thing.needs].accusative}.`,
        },
      };
    if (!unlocked(thing.unlock, stats))
      return {
        id,
        thing,
        offer: { kind: 'locked', text: `${thing.name}: ${unlockText(thing.unlock)}.` },
      };
    return { id, thing, offer: { kind: 'buy', price: thing.price } };
  });
}

/** Rows of every bed (for the page's grid). */
export const BED_ROWS = GARDEN.rows;

export const animalsShown = (): AnimalsState =>
  account.wallet ? animalsOf(account.wallet) : emptyAnimals();
export const wishesShown = (): WishState =>
  account.wallet ? wishesOf(account.wallet) : emptyWishes();

/** A weed up as the page shows it: its cell (`key`, `cellKey`) and the item it asks about. */
export interface WeedShown extends WeedSpot {
  key: string;
  item: ItemKey;
}

/**
 * The weeds up, each with the item its question asks about (`weedItems`:
 * what the child needs to practise, a subject mix, no item twice, by the
 * weed's own seed). A weed with nothing to ask is left out.
 */
export function weedsShown(grade: Grade, words?: readonly Word[]): WeedShown[] {
  const progress = gradeProgress(grade);
  if (!progress) return [];
  const weeds = gardenShown().weeds;
  const items = weedItems(
    weeds,
    progress,
    gradeSubjects(grade).map((s) => s.id),
    Date.now(),
    playableIn(grade, words),
  );
  return weeds.flatMap((w, i) => {
    const item = items[i];
    return item ? [{ ...w, key: cellKey(w), item }] : [];
  });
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
  /** The can's water at the start (a watering round fills it from there). */
  water: number;
}

/**
 * The watering round ("💧 Zalít"): its questions across the grade's
 * subjects (`chooseMixedWatering`), from the progress shown.
 */
export function startWatering(
  grade: Grade,
  words?: readonly Word[],
): GardenRun & { items: WateringItem[] } {
  const progress = gradeProgress(grade);
  const water = gardenShown().water;
  if (!progress) return { items: [], weed: false, water };
  const items = chooseMixedWatering(
    progress,
    gradeSubjects(grade).map((s) => s.id),
    Date.now(),
    Math.random,
    playableIn(grade, words),
  );
  return { items, weed: false, water };
}

/** One weed's question: its item as the round's only item (tier as known). */
export function startWeed(item: ItemKey): GardenRun {
  return {
    items: [{ key: item, play: item, tier: 'known' }],
    weed: true,
    water: gardenShown().water,
  };
}

/** The end of a weed's question, for its done screen (a watering round ends on the world). */
export interface GardenEnd {
  kind: 'weed';
  pulled: boolean;
}

/** What a weed's question did: the rule the wallet runs on its ledger line (pulled when right). */
export const weedEnd = (result: { correct: number; total: number }): GardenEnd => ({
  kind: 'weed',
  pulled: result.total > 0 && result.correct === result.total,
});

/**
 * Where a watering round ends: the world at the bed of `homeArea` (the
 * grade's area if it is open, else the first open bed; the can stands at
 * every bed).
 */
export function wateringEnd(grade: Grade): ReturnType<typeof routes.garden> {
  const place = placeOfArea(homeArea(gardenShown(), grade)) ?? 'flowerbed';
  return routes.garden(grade, { place, filled: true });
}

/** The garden pages' guard: logged out, the grade. */
export function requireGarden(grade: Grade): void {
  if (!account.loggedIn) redirect(307, routes.gradeHome(grade));
}

/** The watering round's guard (its load): as the garden's; nothing to water, the garden. */
export function requireWatering(grade: Grade, words?: readonly Word[]): void {
  requireGarden(grade);
  if (wateringIn(grade, words).length === 0) redirect(307, routes.garden(grade));
}

/**
 * A weed's question's guard (its load, inside the item's subject): as the
 * garden's; no weed asked (an old watering link of a subject) the watering
 * round; a weed that is not up or of another subject, the garden.
 */
export function requireWeed(
  grade: Grade,
  subject: ProgressSubject,
  weed: string | null,
  words?: readonly Word[],
): WeedShown {
  requireGarden(grade);
  if (weed === null) redirect(307, routes.gardenWater(grade));
  const cell = parseCellKey(weed);
  const up = cell ? weedsShown(grade, words).find((w) => w.key === cellKey(cell)) : undefined;
  if (!up || weedSubject(up.item) !== subject) redirect(307, routes.garden(grade));
  return up;
}
