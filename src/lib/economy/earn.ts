/**
 * Earning acorns (F6, owner): a finished game or practice round
 * `EARN.finished`; a good game (`GOOD_STARS` or more) or a practice round
 * where something got better `EARN.good` more; each Odvážlivec `EARN.brave`;
 * in full up to `DAILY_FULL_EARN` from games in the child's local day, all
 * grades together, past it what its medal gives (`PAST_LIMIT_BY_STARS`: gold
 * 2, silver 1; `capped`: a soft limit, owner 2026-12-14); a finished
 * daily challenge of the game's grade `EARN.challenge`, outside the limit.
 * Never taken away, never for a mistake.
 *
 * The browser (the acorns shown at once, "+2" and the acorn on the done screen) and the
 * API (the wallet stored) run this same code on the same progress and batch,
 * so they agree; the API's ledger lines are the record (`LedgerEntry`). Pure,
 * relative imports only.
 */
import { cellKey } from '../garden/garden.js';
import { gardenRound } from '../garden/practice.js';
import { applyToProgress, resultStars, type AppliedAnswer } from '../progress/apply.js';
import type { Arrangement, ResultsBatch } from '../progress/batch.js';
import type { LedgerEntry, ProgressFile } from '../progress/files.js';
import { PRACTICE_VARIANT } from '../progress/practice.js';
import { normalizeNest } from '../nest/state.js';
import { applyChange } from './changes.js';
import { challengeDone, challengeKey, dailyChallenges, dayGames, paidIn } from './challenges.js';
import { daysFrom, localDayAt } from './days.js';
import {
  CHALLENGES_PER_DAY,
  DAILY_FULL_EARN,
  PAST_LIMIT_BY_STARS,
  EARN,
  EARN_WINDOW_DAYS,
  GOOD_STARS,
} from './numbers.js';
import { keepDays, withApplied, type DayEarned, type WalletFile } from './wallet.js';
import { tickYard } from './yard.js';

/** What each game of a batch brought (the done screen's line). */
export interface GameAward {
  /** Acorns, the challenges it finished included. */
  n: number;
  /** The soft daily limit took some or all of the game's own acorns (`PAST_LIMIT_BY_STARS` still paid). */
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
  reuse?: boolean;
}): Earned {
  const { wallet, batch, now, login } = input;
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
  /**
   * The last finished game of each local day and grade in the batch (by
   * `<day>|<grade>`): it finishes that grade's challenges of the day.
   */
  const lastOfDay = new Map<string, { d: string; grade: string; game: string }>();

  /**
   * A mixed watering round (one game per subject, `BatchGame.round`): its
   * games by round id, so the last of them earns for the whole round (good
   * when any of them made something better, every Odvážlivec counted) and
   * the others are its parts (`pt`: they water, earn nothing, count once).
   */
  const roundGames = new Map<string, number[]>();
  batch.games.forEach((game, i) => {
    if (game.finished && game.round !== undefined && gardenRound(game.variant))
      roundGames.set(game.round, [...(roundGames.get(game.round) ?? []), i]);
  });

  batch.games.forEach((game, i) => {
    if (!game.finished) return;
    const tz = game.tz ?? 0;
    const d = localDayAt(game.started, tz);
    const late = daysFrom(d, localDayAt(now, tz)) > EARN_WINDOW_DAYS;
    // The garden's rounds earn like a practice round (F6b).
    const round = gardenRound(game.variant);
    const practice = game.variant === PRACTICE_VARIANT || round !== undefined;
    const together = game.round !== undefined ? roundGames.get(game.round) : undefined;
    const part = together !== undefined && together.at(-1) !== i;
    const games = together ?? [i];
    const stars = game.result ? resultStars(game.result) : 0;
    const good = practice ? games.some((g) => improved.has(g)) : stars >= GOOD_STARS;
    const braves = games.reduce((n, g) => n + (brave.get(g) ?? 0), 0);
    const full = late || part ? 0 : EARN.finished + (good ? EARN.good : 0) + braves * EARN.brave;
    // In full up to the day's limit; past it what the medal gives (never less for the game
    // that crosses it).
    const room = Math.max(0, DAILY_FULL_EARN - usedOn(d));
    const past = PAST_LIMIT_BY_STARS[stars] ?? 0;
    const n = full === 0 ? 0 : Math.min(full, Math.max(Math.min(full, room), past));
    used.set(d, usedOn(d) + n);
    const entry: LedgerEntry = {
      at,
      n,
      why: 'game',
      d,
      game: game.id,
      b: batch.id,
      gr: game.grade,
    };
    if (n < full) entry.capped = 1;
    if (part) entry.pt = 1;
    if (round) {
      entry.gd = round.kind;
      if (round.kind === 'weed') entry.w = cellKey(round.weed);
      entry.a = game.result?.total ?? 0;
      entry.r = game.result?.correct ?? 0;
    }
    entries.push(entry);
    if (!late && !part)
      lastOfDay.set(`${d}|${game.grade}`, { d, grade: game.grade, game: game.id });
  });

  for (const { d, grade, game: gameId } of lastOfDay.values()) {
    const paid = wallet.days[d]?.c ?? [];
    let count = paidIn(paid, grade);
    const games = dayGames(progress.recent, d, grade);
    for (const challenge of dailyChallenges(d, login, grade)) {
      if (count >= CHALLENGES_PER_DAY) break;
      const key = challengeKey(grade, challenge.id);
      if (paid.includes(key) || !challengeDone(challenge, games)) continue;
      entries.push({
        at,
        n: EARN.challenge,
        why: 'challenge',
        d,
        ch: key,
        game: gameId,
        b: batch.id,
      });
      count++;
    }
  }
  // Free changes of the garden, in the order made, after the games (F6b).
  batch.changes?.forEach((change, i) =>
    entries.push({
      at,
      n: 0,
      why: 'change',
      b: batch.id,
      i,
      gr: change.grade,
      kind: change.kind,
      args: change.args,
    }),
  );
  return { progress, entries };
}

/**
 * The wallet after a batch's `entries` (game, challenge and change lines):
 * the acorns, the games counted, the day's counters, the garden, feeder and
 * wishes ticked by its games (`tickYard`), then its free changes in their
 * order; `id` (the batch) marked applied, so the same batch never pays
 * twice. An arrangement that rode with the batch is put on (only owned
 * things, `normalizeNest`).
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
    if (e.why === 'shop' || e.why === 'change') continue;
    acorns += e.n;
    // A mixed watering round counts as one game: its parts (`pt`) do not.
    if (e.why === 'game' && !e.pt) games++;
    if (!e.d) continue;
    const day = days[e.d] ?? { g: 0, c: [] };
    days[e.d] =
      e.why === 'game'
        ? { ...day, g: day.g + e.n, ...(e.pt ? {} : { f: (day.f ?? 0) + 1 }) }
        : { ...day, c: e.ch && !day.c.includes(e.ch) ? [...day.c, e.ch] : day.c };
  }
  let next: WalletFile = {
    ...wallet,
    acorns: Math.max(0, acorns),
    games,
    days: keepDays(days),
    applied: withApplied(wallet.applied, id),
    updated: now,
  };
  next = tickYard(next, entries);
  const changes = entries.filter((e) => e.why === 'change').sort((a, b) => (a.i ?? 0) - (b.i ?? 0));
  for (const change of changes) next = applyChange(next, change);
  if (nest) next.nest = arrange(wallet.nest, nest);
  return next;
}

/**
 * The nest with an arrangement put on: only owned things, each in its own
 * slot; the active tricks as sent (only owned ones, at most three).
 */
export function arrange(nest: WalletFile['nest'], arrangement: Arrangement): WalletFile['nest'] {
  return normalizeNest({
    ...nest,
    worn: { ...nest.worn, ...arrangement.worn },
    placed: { ...nest.placed, ...arrangement.placed },
    tricks: arrangement.tricks ?? nest.tricks,
  });
}

/** The award of each finished game in `entries`, by game id. */
export function awardsOf(entries: readonly LedgerEntry[]): Map<string, GameAward> {
  const awards = new Map<string, GameAward>();
  for (const e of entries) {
    if (!e.game || e.why === 'shop' || e.why === 'change') continue;
    const award = awards.get(e.game) ?? { n: 0, capped: false, challenges: [] };
    award.n += e.n;
    if (e.capped) award.capped = true;
    if (e.why === 'challenge' && e.ch) award.challenges.push(e.ch);
    awards.set(e.game, award);
  }
  return awards;
}
