/**
 * Applying a results batch (accounts plan, A10, Data): the browser and the
 * API run the same code, so the cache in the browser and the files in R2
 * agree. Pure: every function returns new values.
 */
import { resultSummary } from '../data/scoring.js';
import { dayOf, type BatchGame, type BatchResult, type ResultsBatch } from './batch.js';
import {
  emptyProgress,
  type BestResult,
  type HistoryFile,
  type HistoryGame,
  type ItemProgress,
  type ParentAction,
  type ProgressFile,
  type RecentGame,
} from './files.js';

export const MAX_LEVEL = 4;
/** An item known (4) and not seen for this long is due again: it counts as 3 ("připomenout"). */
export const REVIEW_AFTER_DAYS = 14;
/** Batch ids kept in progress.json to store a batch sent twice only once. */
export const APPLIED_KEPT = 200;
/**
 * Items progress.json holds at most; answers to further new items are not
 * counted (history keeps them). Far more than a grade has (about 2,000).
 */
export const MAX_ITEMS = 5000;

/**
 * Games kept in `recent` (progress.json): this many days back from the last
 * write, so "Tento týden" (since Monday, local time, in any time zone) is
 * always inside, and at most `RECENT_KEPT` of them.
 */
export const RECENT_DAYS = 10;
export const RECENT_KEPT = 500;

const DAY_MS = 86_400_000;

/**
 * A10: the first answer sets the level, a right one to 2 ("učím se"), a
 * wrong one to 1 ("nejde mi"). Then right is one up (at most 4), wrong two
 * down, never below 1 (0 means never played).
 */
export function nextLevel(level: number, right: boolean): number {
  if (level === 0) return right ? 2 : 1;
  return right ? Math.min(MAX_LEVEL, level + 1) : Math.max(1, level - 2);
}

/** The level now: a known item not seen for 14 days drops to 3. */
export function currentLevel(item: Pick<ItemProgress, 'l' | 't'>, now: number): number {
  if (item.l < MAX_LEVEL || item.t === undefined) return item.l;
  return now - Date.parse(item.t) >= REVIEW_AFTER_DAYS * DAY_MS ? MAX_LEVEL - 1 : item.l;
}

const blankItem = (): ItemProgress => ({ l: 0, r: 0, w: 0 });

/** Stars of a result, as the done screen shows them. */
export const resultStars = (result: BatchResult): number => resultSummary(result).stars ?? 0;

/** Where a game's best result is kept: the game, and its variant when it has one. */
export const bestKey = (game: Pick<BatchGame, 'game' | 'variant'>): string =>
  game.variant ? `${game.game}:${game.variant}` : game.game;

/** Better: more stars, then a larger share right, then a shorter time. */
function isBetter(next: BestResult, old: BestResult | undefined): boolean {
  if (!old) return true;
  if (next.stars !== old.stars) return next.stars > old.stars;
  const share = next.correct / next.total - old.correct / old.total;
  if (share !== 0) return share > 0;
  if (next.time !== undefined && old.time !== undefined) return next.time < old.time;
  return false;
}

/** Notes a game in `recent` (in place): a game sent in parts adds to its entry. */
function noteRecent(recent: RecentGame[], game: BatchGame): void {
  const n = game.answers.length + game.practised.length;
  const i = recent.findIndex((r) => r.id === game.id);
  if (i === -1) recent.push({ id: game.id, g: game.game, at: game.started, n });
  else recent[i] = { ...recent[i], n: recent[i].n + n };
}

/** `recent` in order, without games older than `RECENT_DAYS` before `now`. */
function trimRecent(recent: RecentGame[], now: string): RecentGame[] {
  const from = Date.parse(now) - RECENT_DAYS * DAY_MS;
  return recent
    .filter((r) => Date.parse(r.at) >= from)
    .sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0))
    .slice(-RECENT_KEPT);
}

/** Applies one game to `progress` in place; `count` is the number of items so far. */
function applyGame(progress: ProgressFile, game: BatchGame, count: { items: number }): void {
  noteRecent((progress.recent ??= []), game);
  const item = (key: string): ItemProgress | null => {
    const known = progress.items[key];
    if (known) return known;
    if (count.items >= MAX_ITEMS) return null;
    count.items++;
    return blankItem();
  };
  for (const answer of game.answers) {
    const it = item(answer.item);
    if (!it) continue;
    const at = Date.parse(answer.at);
    const next: ItemProgress = {
      ...it,
      l: nextLevel(currentLevel(it, at), answer.right),
      r: it.r + (answer.right ? 1 : 0),
      w: it.w + (answer.right ? 0 : 1),
      t: it.t && it.t > answer.at ? it.t : answer.at,
    };
    // Known since (the parent's "Vývoj"): set on reaching 4, kept while at 4
    // (also when due again and answered right), gone below 4.
    if (next.l < MAX_LEVEL) delete next.k;
    else if (it.l < MAX_LEVEL || next.k === undefined) next.k = answer.at;
    progress.items[answer.item] = next;
  }
  for (const key of game.practised) {
    const it = item(key);
    if (it) progress.items[key] = { ...it, p: (it.p ?? 0) + 1 };
  }
  if (game.finished && game.result) {
    const best: BestResult = {
      ...game.result,
      stars: resultStars(game.result),
      at: game.started,
    };
    const key = bestKey(game);
    if (isBetter(best, progress.best[key])) progress.best[key] = best;
  }
}

/**
 * The progress after `batch`. A batch already applied (its id in `applied`)
 * changes nothing; the same game sent again in a new batch carries only its
 * new answers (the queue sends each answer once).
 */
export function applyToProgress(
  progress: ProgressFile,
  batch: ResultsBatch,
  now: string,
  { reuse = false }: { reuse?: boolean } = {},
): ProgressFile {
  if (progress.applied.includes(batch.id)) return progress;
  // Copied where it changes, so `progress` stays as it was; `reuse` (the API,
  // which parsed it for this request only) skips copying thousands of items.
  const next: ProgressFile = {
    ...progress,
    items: reuse ? progress.items : { ...progress.items },
    best: reuse ? progress.best : { ...progress.best },
    recent: [...(progress.recent ?? [])],
  };
  const count = { items: Object.keys(next.items).length };
  for (const game of batch.games) applyGame(next, game, count);
  next.recent = trimRecent(next.recent ?? [], now);
  next.applied = [...progress.applied, batch.id].slice(-APPLIED_KEPT);
  next.updated = now;
  return next;
}

/**
 * The progress after a parent's changes (F3, A19), in order: `known` sets
 * level 4 as if answered right just now (so it is not due at once), keeping
 * its counts; `reset` forgets the item (level 0, counts cleared). The API and
 * `rebuildProgress` (from the history) run the same code. One copy of the
 * items for all changes ("Umí to" for 100 words at once stays cheap).
 */
export function applyParentActions(
  progress: ProgressFile,
  actions: readonly ParentAction[],
): ProgressFile {
  const items = { ...progress.items };
  let count = Object.keys(items).length;
  let updated: string | null = null;
  for (const action of actions) {
    const old = items[action.item];
    if (action.action === 'reset') {
      if (!old) continue;
      delete items[action.item];
      count--;
    } else {
      if (!old && count >= MAX_ITEMS) continue;
      if (!old) count++;
      const base = old ?? blankItem();
      items[action.item] = {
        ...base,
        l: MAX_LEVEL,
        t: base.t && base.t > action.at ? base.t : action.at,
        k: base.l === MAX_LEVEL && base.k ? base.k : action.at,
      };
    }
    updated = action.at;
  }
  return updated === null ? progress : { ...progress, items, updated };
}

/**
 * The progress with items as the API stored them (null: not there): the app
 * shows what the server answered after a parent's change, never its guess.
 */
export function withStoredItems(
  progress: ProgressFile,
  stored: Readonly<Record<string, ItemProgress | null>>,
): ProgressFile {
  const items = { ...progress.items };
  for (const [key, item] of Object.entries(stored)) {
    if (item) items[key] = item;
    else delete items[key];
  }
  return { ...progress, items };
}

/** One parent change (`applyParentActions` with one). */
export const applyParentAction = (progress: ProgressFile, action: ParentAction): ProgressFile =>
  applyParentActions(progress, [action]);

/** The history day with a parent's change added (in time order); the same change twice is kept once. */
export function addParentAction(history: HistoryFile, action: ParentAction): HistoryFile {
  const actions = history.actions ?? [];
  if (
    actions.some((a) => a.item === action.item && a.action === action.action && a.at === action.at)
  )
    return history;
  const next = [...actions, action].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
  return { ...history, actions: next };
}

/** The days a batch writes to. */
export const batchDays = (batch: ResultsBatch): string[] =>
  [...new Set(batch.games.map((g) => dayOf(g.started)))].sort();

/**
 * The history day after `batch`: its games of that day added, or merged into
 * the game with the same id (more answers, the result at the end). A batch
 * already in a game changes nothing.
 */
export function applyToHistory(history: HistoryFile, batch: ResultsBatch): HistoryFile {
  const games = [...history.games];
  for (const game of batch.games) {
    if (dayOf(game.started) !== history.day) continue;
    const i = games.findIndex((g) => g.id === game.id);
    if (i === -1) {
      const entry: HistoryGame = { ...structuredClone(game), batches: [batch.id] };
      games.push(entry);
      continue;
    }
    const old = games[i];
    if (old.batches.includes(batch.id)) continue;
    const merged: HistoryGame = {
      ...old,
      finished: old.finished || game.finished,
      answers: [...old.answers, ...game.answers],
      practised: [...old.practised, ...game.practised],
      batches: [...old.batches, batch.id],
    };
    if (game.result) merged.result = game.result;
    if (game.seconds !== undefined) merged.seconds = game.seconds;
    games[i] = merged;
  }
  games.sort((a, b) => (a.started < b.started ? -1 : a.started > b.started ? 1 : 0));
  return { ...history, games };
}

/**
 * progress.json made again from the history (`pnpm user:rebuild`): every
 * stored game and parent's change replayed in time order (a game at its
 * start, a change at its time), so a hand edit of progress.json never breaks
 * anything for good.
 */
export function rebuildProgress(
  grade: string,
  histories: HistoryFile[],
  now: string,
): ProgressFile {
  let progress = emptyProgress(grade, now);
  type Event = { at: string; game?: HistoryGame; action?: ParentAction };
  const events: Event[] = [
    ...histories.flatMap((h) => h.games.map((game): Event => ({ at: game.started, game }))),
    ...histories.flatMap((h) =>
      (h.actions ?? []).map((action): Event => ({ at: action.at, action })),
    ),
  ].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
  const applied: string[] = [];
  for (const { game, action } of events) {
    if (action) {
      progress = applyParentAction(progress, action);
      continue;
    }
    if (!game) continue;
    const { batches, ...rest } = game;
    progress = applyToProgress(
      progress,
      { version: 1, id: `rebuild-${game.id}`, games: [rest] },
      now,
    );
    applied.push(...batches.filter((b) => !applied.includes(b)));
  }
  return { ...progress, applied: applied.slice(-APPLIED_KEPT), updated: now };
}
