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
  type GamePart,
  type HistoryFile,
  type HistoryGame,
  type ItemProgress,
  type ParentAction,
  type ProgressFile,
  type RecentGame,
  type StickerMark,
} from './files.js';
import { effectiveLevel, MAX_LEVEL, nextReview, quickReturn } from './review.js';

export { effectiveLevel, MAX_LEVEL } from './review.js';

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

/**
 * The sticker mark after an answer took an item to `level` (A14, F5): once
 * reached, "umím" stays in the album (2), and 3 when the item was "nejde mi"
 * on the way (Odvážlivec); before that, 1 notes that it was "nejde mi". An
 * item from before the mark (none) counts its level: 4 reached, 1 hard.
 */
export function nextMark(
  item: Pick<ItemProgress, 'l' | 's'>,
  level: number,
): StickerMark | undefined {
  if (item.s === 2 || item.s === 3) return item.s;
  const hard = item.s === 1 || item.l === 1 || level === 1;
  if (item.l === MAX_LEVEL || level === MAX_LEVEL) return hard && item.l !== MAX_LEVEL ? 3 : 2;
  return hard ? 1 : undefined;
}

const blankItem = (): ItemProgress => ({ l: 0, r: 0, w: 0 });

/** Stars of a result, as the done screen shows them. */
export const resultStars = (result: BatchResult): number => resultSummary(result).stars ?? 0;

/** Where a game's best result is kept in its grade's `best`: the game, and its variant when it has one. */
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
  const right = game.answers.filter((a) => a.right).length;
  const i = recent.findIndex((r) => r.id === game.id);
  const old: RecentGame =
    i === -1 ? { id: game.id, g: game.game, gr: game.grade, at: game.started, n: 0 } : recent[i];
  const next: RecentGame = { ...old, n: old.n + n };
  if (right > 0 || old.r !== undefined) next.r = (old.r ?? 0) + right;
  if (game.tz !== undefined) next.z = game.tz;
  if (game.variant !== undefined) next.v = game.variant;
  if (game.round !== undefined) next.rd = game.round;
  if (game.finished) {
    next.f = 1;
    if (game.result) next.s = resultStars(game.result);
  }
  if (i === -1) recent.push(next);
  else recent[i] = next;
}

/**
 * An answer as applied (`applyToProgress`'s `observe`): the item before
 * (undefined: new) and after, and the index of its game in the batch. The
 * acorns (src/lib/economy/earn.ts) are counted from these, so the browser
 * and the API count them from the same steps.
 */
export interface AppliedAnswer {
  game: number;
  key: string;
  before: ItemProgress | undefined;
  after: ItemProgress;
  /** The level before the answer, as it counted then (a known item due again 3 or 2, `effectiveLevel`). */
  level: number;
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
function applyGame(
  progress: ProgressFile,
  game: BatchGame,
  count: { items: number },
  observe?: (answer: Omit<AppliedAnswer, 'game'>) => void,
): void {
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
    const was = effectiveLevel(it, at);
    // A right answer on a known item due again: straight back to "umím".
    const level = quickReturn(it, answer.right, at) ? MAX_LEVEL : nextLevel(was, answer.right);
    const next: ItemProgress = {
      ...it,
      l: level,
      r: it.r + (answer.right ? 1 : 0),
      w: it.w + (answer.right ? 0 : 1),
      t: it.t && it.t > answer.at ? it.t : answer.at,
    };
    // Known since (the parent's "Vývoj"): set on reaching 4, kept while at 4
    // (also when due again and answered right), gone below 4.
    if (next.l < MAX_LEVEL) delete next.k;
    else if (it.l < MAX_LEVEL || next.k === undefined) next.k = answer.at;
    const review = nextReview(it, level, answer.at, next.t!);
    if (review.i === undefined) delete next.i;
    else next.i = review.i;
    if (review.b === undefined) delete next.b;
    else next.b = review.b;
    const mark = nextMark(it, level);
    if (mark !== undefined) next.s = mark;
    observe?.({ key: answer.item, before: progress.items[answer.item], after: next, level: was });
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
    const grade = progress.best[game.grade] ?? {};
    if (isBetter(best, grade[key])) progress.best[game.grade] = { ...grade, [key]: best };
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
  { reuse = false, observe }: { reuse?: boolean; observe?: (answer: AppliedAnswer) => void } = {},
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
  batch.games.forEach((game, i) =>
    applyGame(next, game, count, observe && ((a) => observe({ ...a, game: i }))),
  );
  next.recent = trimRecent(next.recent ?? [], now);
  next.applied = [...progress.applied, batch.id].slice(-APPLIED_KEPT);
  next.updated = now;
  return next;
}

/**
 * The progress after a parent's changes (F3, A19), in order: `known` sets
 * level 4 as if answered right just now (so it is not due at once), keeping
 * its counts, and gives the album sticker as reached (`s` 2, an earned 3
 * kept); `reset` forgets the item (level 0, counts and sticker cleared). The API and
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
      const known: ItemProgress = {
        ...base,
        l: MAX_LEVEL,
        t: base.t && base.t > action.at ? base.t : action.at,
        k: base.l === MAX_LEVEL && base.k ? base.k : action.at,
        // The album keeps the sticker (A14): reached, never Odvážlivec, as
        // the child did not climb from "nejde mi" in a game.
        s: base.s === 2 || base.s === 3 ? base.s : 2,
      };
      // Seen now: a known item keeps its review interval and when it began,
      // another starts at the first now.
      const began = base.l === MAX_LEVEL ? (base.b ?? base.t) : undefined;
      if (base.l !== MAX_LEVEL) delete known.i;
      if (began === undefined || began === known.t) delete known.b;
      else known.b = began;
      items[action.item] = known;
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

const partOf = (game: BatchGame, rcv: string): GamePart => ({
  rcv,
  a: game.answers.length,
  p: game.practised.length,
});

/** The days a batch writes to. */
export const batchDays = (batch: ResultsBatch): string[] =>
  [...new Set(batch.games.map((g) => dayOf(g.started)))].sort();

/**
 * The history day after `batch`: its games of that day added, or merged into
 * the game with the same id (more answers, the result at the end). A batch
 * already in a game changes nothing.
 */
export function applyToHistory(
  history: HistoryFile,
  batch: ResultsBatch,
  rcv?: string,
): HistoryFile {
  const games = [...history.games];
  for (const game of batch.games) {
    if (dayOf(game.started) !== history.day) continue;
    const i = games.findIndex((g) => g.id === game.id);
    if (i === -1) {
      const entry: HistoryGame = { ...structuredClone(game), batches: [batch.id] };
      if (rcv) entry.parts = [partOf(game, rcv)];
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
    if (rcv) merged.parts = [...(old.parts ?? []), partOf(game, rcv)];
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
export function rebuildProgress(histories: HistoryFile[], now: string): ProgressFile {
  let progress = emptyProgress(now);
  // Everything in the order the API applied it: each part of a game when it
  // arrived (`rcv`; files without parts: the game at its start), each parent
  // change at its time (the server's). The sort is stable: a tie keeps the
  // order of the files.
  type Event = { at: string; game?: HistoryGame; part?: number; action?: ParentAction };
  const events: Event[] = [];
  for (const h of histories) {
    for (const game of h.games) {
      const parts = gameParts(game);
      if (!parts) events.push({ at: game.started, game });
      else parts.forEach((part, i) => events.push({ at: part.rcv, game, part: i }));
    }
    for (const action of h.actions ?? []) events.push({ at: action.at, action });
  }
  events.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
  const applied: string[] = [];
  for (const { game, part, action } of events) {
    if (action) {
      progress = applyParentAction(progress, action);
      continue;
    }
    if (!game) continue;
    const { batches, ...rest } = game;
    delete rest.parts;
    const piece = part === undefined ? rest : slicePart(rest, gameParts(game)!, part);
    progress = applyToProgress(
      progress,
      { version: 1, id: `rebuild-${game.id}-${part ?? 0}`, games: [piece] },
      now,
    );
    const ids = part === undefined ? batches : batches.slice(part, part + 1);
    applied.push(...ids.filter((b) => !applied.includes(b)));
  }
  return { ...progress, applied: applied.slice(-APPLIED_KEPT), updated: now };
}

/** A game's parts when they account for all its answers and practised items, else null. */
function gameParts(game: HistoryGame): GamePart[] | null {
  const parts = game.parts;
  if (!parts?.length || parts.length !== game.batches.length) return null;
  const a = parts.reduce((n, p) => n + p.a, 0);
  const p = parts.reduce((n, x) => n + x.p, 0);
  return a === game.answers.length && p === game.practised.length ? parts : null;
}

/** Part `i` of a game as its batch brought it (the result and the end with the last part). */
function slicePart(game: BatchGame, parts: GamePart[], i: number): BatchGame {
  const a0 = parts.slice(0, i).reduce((n, p) => n + p.a, 0);
  const p0 = parts.slice(0, i).reduce((n, p) => n + p.p, 0);
  const last = i === parts.length - 1;
  const piece: BatchGame = {
    ...game,
    answers: game.answers.slice(a0, a0 + parts[i].a),
    practised: game.practised.slice(p0, p0 + parts[i].p),
    finished: last ? game.finished : false,
  };
  if (!last) {
    delete piece.result;
    delete piece.seconds;
  }
  return piece;
}
