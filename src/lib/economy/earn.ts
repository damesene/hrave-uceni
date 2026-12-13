/**
 * Earning acorns (F6, owner): a finished game or practice round
 * `EARN.finished`; a good game (`GOOD_STARS` or more) or a practice round
 * where something got better `EARN.good` more; each Odvážlivec `EARN.brave`;
 * at most `DAILY_GAME_CAP` from games in the child's local day (past it the
 * game still plays and counts, `capped`); a finished daily challenge
 * `EARN.challenge`, outside the cap. Never taken away, never for a mistake.
 *
 * The browser (the acorns shown at once, "+2 🌰" on the done screen) and the
 * API (the wallet stored) run this same code on the same progress and batch,
 * so they agree; the API's ledger lines are the record (`LedgerEntry`). Pure,
 * relative imports only.
 */
import { applyToProgress, resultStars, type AppliedAnswer } from '../progress/apply.js';
import type { Arrangement, ResultsBatch } from '../progress/batch.js';
import type { LedgerEntry, ProgressFile } from '../progress/files.js';
import { PRACTICE_VARIANT } from '../progress/practice.js';
import { normalizeNest } from '../nest/state.js';
import { challengeDone, dailyChallenges, dayGames } from './challenges.js';
import { daysFrom, localDayAt } from './days.js';
import {
  CHALLENGES_PER_DAY,
  DAILY_GAME_CAP,
  EARN,
  EARN_WINDOW_DAYS,
  GOOD_STARS,
} from './numbers.js';
import { keepDays, withApplied, type DayEarned, type WalletFile } from './wallet.js';

/** What each game of a batch brought (the done screen's line). */
export interface GameAward {
  /** Acorns, the challenges it finished included. */
  n: number;
  /** The daily cap took some or all of the game's own acorns. */
  capped: boolean;
  /** Challenges it finished. */
  challenges: string[];
}

export interface Earned {
  /** The progress after the batch (the same as `applyToProgress`). */
  progress: ProgressFile;
  /** The ledger lines, in order; none for a batch applied before. */
  entries: LedgerEntry[];
}

/**
 * The progress after `batch` and the acorns it earns against the wallet's
 * counters. `now` is when it is stored (the API's time; the browser's own
 * for what waits). `reuse` as in `applyToProgress`.
 */
export function earnBatch(input: {
  wallet: Pick<WalletFile, 'days'>;
  progress: ProgressFile;
  batch: ResultsBatch;
  now: number;
  login: string;
  grade: string;
  reuse?: boolean;
}): Earned {
  const { wallet, batch, now, login, grade } = input;
  const at = new Date(now).toISOString();
  if (input.progress.applied.includes(batch.id)) return { progress: input.progress, entries: [] };

  const improved = new Set<number>();
  const brave = new Map<number, number>();
  const observe = (a: AppliedAnswer) => {
    if (a.before && a.before.l > 0 && a.after.l > a.level) improved.add(a.game);
    if (a.before?.s !== 3 && a.after.s === 3) brave.set(a.game, (brave.get(a.game) ?? 0) + 1);
  };
  const progress = applyToProgress(input.progress, batch, at, {
    reuse: input.reuse,
    observe,
  });

  const used = new Map<string, number>();
  const usedOn = (d: string) => used.get(d) ?? wallet.days[d]?.g ?? 0;
  const entries: LedgerEntry[] = [];
  /** The last finished game of each local day in the batch: it finishes the day's challenges. */
  const lastOfDay = new Map<string, string>();

  batch.games.forEach((game, i) => {
    if (!game.finished) return;
    const tz = game.tz ?? 0;
    const d = localDayAt(game.started, tz);
    const late = daysFrom(d, localDayAt(now, tz)) > EARN_WINDOW_DAYS;
    const practice = game.variant === PRACTICE_VARIANT;
    const stars = game.result ? resultStars(game.result) : 0;
    const good = practice ? improved.has(i) : stars >= GOOD_STARS;
    const full = late
      ? 0
      : EARN.finished + (good ? EARN.good : 0) + (brave.get(i) ?? 0) * EARN.brave;
    const n = Math.min(full, Math.max(0, DAILY_GAME_CAP - usedOn(d)));
    used.set(d, usedOn(d) + n);
    const entry: LedgerEntry = { at, n, why: 'game', d, game: game.id, b: batch.id };
    if (n < full) entry.capped = 1;
    entries.push(entry);
    if (!late) lastOfDay.set(d, game.id);
  });

  for (const [d, gameId] of lastOfDay) {
    const paid = wallet.days[d]?.c ?? [];
    let count = paid.length;
    const games = dayGames(progress.recent, d);
    for (const challenge of dailyChallenges(d, login, grade)) {
      if (count >= CHALLENGES_PER_DAY) break;
      if (paid.includes(challenge.id) || !challengeDone(challenge, games)) continue;
      entries.push({
        at,
        n: EARN.challenge,
        why: 'challenge',
        d,
        ch: challenge.id,
        game: gameId,
        b: batch.id,
      });
      count++;
    }
  }
  return { progress, entries };
}

/**
 * The wallet after earning `entries` (game and challenge lines): the acorns,
 * the games counted, the day's counters; `id` (the batch) marked applied, so
 * the same batch never pays twice. An arrangement that rode with the batch is
 * put on (only owned things, `normalizeNest`).
 */
export function applyEarnings(
  wallet: WalletFile,
  entries: readonly LedgerEntry[],
  id: string,
  now: string,
  nest?: Arrangement,
): WalletFile {
  if (wallet.applied.includes(id)) return wallet;
  const days: Record<string, DayEarned> = { ...wallet.days };
  let acorns = wallet.acorns;
  let games = wallet.games;
  for (const e of entries) {
    if (e.why === 'shop') continue;
    acorns += e.n;
    if (e.why === 'game') games++;
    if (!e.d) continue;
    const day = days[e.d] ?? { g: 0, c: [] };
    days[e.d] =
      e.why === 'game'
        ? { ...day, g: day.g + e.n }
        : { ...day, c: e.ch && !day.c.includes(e.ch) ? [...day.c, e.ch] : day.c };
  }
  const next: WalletFile = {
    ...wallet,
    acorns: Math.max(0, acorns),
    games,
    days: keepDays(days),
    applied: withApplied(wallet.applied, id),
    updated: now,
  };
  if (nest) next.nest = arrange(wallet.nest, nest);
  return next;
}

/** The nest with an arrangement put on: only owned things, each in its own slot. */
export function arrange(nest: WalletFile['nest'], arrangement: Arrangement): WalletFile['nest'] {
  return normalizeNest({
    ...nest,
    worn: { ...nest.worn, ...arrangement.worn },
    placed: { ...nest.placed, ...arrangement.placed },
  });
}

/** The award of each finished game in `entries`, by game id. */
export function awardsOf(entries: readonly LedgerEntry[]): Map<string, GameAward> {
  const awards = new Map<string, GameAward>();
  for (const e of entries) {
    if (!e.game || e.why === 'shop') continue;
    const award = awards.get(e.game) ?? { n: 0, capped: false, challenges: [] };
    award.n += e.n;
    if (e.capped) award.capped = true;
    if (e.why === 'challenge' && e.ch) award.challenges.push(e.ch);
    awards.set(e.game, award);
  }
  return awards;
}
