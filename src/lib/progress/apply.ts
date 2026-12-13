/**
 * Applying a results batch (accounts plan, A10, Data): the browser and the
 * API run the same code, so the cache in the browser and the files in R2
 * agree. Pure: every function returns new values.
 */
import { resultSummary } from '../data/scoring.js';
import { monthOf, type BatchGame, type BatchResult, type ResultsBatch } from './batch.js';
import {
  emptyProgress,
  type BestResult,
  type HistoryFile,
  type HistoryGame,
  type ItemProgress,
  type ProgressFile,
} from './files.js';

export const MAX_LEVEL = 4;
/** An item known (4) and not seen for this long is due again: it counts as 3 ("připomenout"). */
export const REVIEW_AFTER_DAYS = 14;
/** Batch ids kept in progress.json to store a batch sent twice only once. */
export const APPLIED_KEPT = 200;

const DAY_MS = 86_400_000;

/** A10: right one up (at most 4); wrong two down, never below 1 (0 means never played). */
export function nextLevel(level: number, right: boolean): number {
  return right ? Math.min(MAX_LEVEL, level + 1) : Math.max(1, level - 2);
}

/** The level now: a known item not seen for 14 days drops to 3. */
export function currentLevel(item: Pick<ItemProgress, 'level' | 'last'>, now: number): number {
  if (item.level < MAX_LEVEL || item.last === null) return item.level;
  return now - Date.parse(item.last) >= REVIEW_AFTER_DAYS * DAY_MS ? MAX_LEVEL - 1 : item.level;
}

const blankItem = (): ItemProgress => ({ level: 0, right: 0, wrong: 0, practised: 0, last: null });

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

function applyGame(progress: ProgressFile, game: BatchGame): void {
  for (const answer of game.answers) {
    const item = progress.items[answer.item] ?? blankItem();
    const at = Date.parse(answer.at);
    progress.items[answer.item] = {
      ...item,
      level: nextLevel(currentLevel(item, at), answer.right),
      right: item.right + (answer.right ? 1 : 0),
      wrong: item.wrong + (answer.right ? 0 : 1),
      last: item.last && item.last > answer.at ? item.last : answer.at,
    };
  }
  for (const key of game.practised) {
    const item = progress.items[key] ?? blankItem();
    progress.items[key] = { ...item, practised: item.practised + 1 };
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
  const month = monthOf(game.started);
  if (!progress.months.includes(month)) progress.months = [...progress.months, month].sort();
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
): ProgressFile {
  if (progress.applied.includes(batch.id)) return progress;
  const next: ProgressFile = structuredClone(progress);
  for (const game of batch.games) applyGame(next, game);
  next.applied = [...next.applied, batch.id].slice(-APPLIED_KEPT);
  next.updated = now;
  return next;
}

/** The months a batch writes to. */
export const batchMonths = (batch: ResultsBatch): string[] =>
  [...new Set(batch.games.map((g) => monthOf(g.started)))].sort();

/**
 * The history month after `batch`: its games of that month added, or merged
 * into the game with the same id (more answers, the result at the end). A
 * batch already in a game changes nothing.
 */
export function applyToHistory(history: HistoryFile, batch: ResultsBatch): HistoryFile {
  const games = [...history.games];
  for (const game of batch.games) {
    if (monthOf(game.started) !== history.month) continue;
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
 * stored batch replayed in order, so a hand edit of progress.json never
 * breaks anything for good.
 */
export function rebuildProgress(
  grade: string,
  histories: HistoryFile[],
  now: string,
): ProgressFile {
  let progress = emptyProgress(grade, now);
  const games = histories
    .flatMap((h) => h.games)
    .sort((a, b) => (a.started < b.started ? -1 : a.started > b.started ? 1 : 0));
  for (const game of games) {
    const { batches, ...rest } = game;
    progress = applyToProgress(
      progress,
      { version: 1, id: `rebuild-${game.id}`, games: [rest] },
      now,
    );
    progress.applied = progress.applied.filter((id) => !id.startsWith('rebuild-'));
    progress.applied = [...new Set([...progress.applied, ...batches])].slice(-APPLIED_KEPT);
  }
  progress.updated = now;
  return progress;
}
