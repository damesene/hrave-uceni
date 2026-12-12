import { ENGLISH_GAMES, type EnglishGame } from '#lib/curriculum/games.js';
import { SCORING_MODES, type ScoringMode } from '#lib/data/scoring.js';

/** What a finished game reports; travels in the results URL so a refresh keeps it. */
export interface GameResult {
  correct: number;
  total: number;
  mode: ScoringMode;
  /** Seconds, for time-scored games that were played without a mistake. */
  time?: number;
}

/** The result, then the game that reported it (`game`), so the results page can play it again. */
export function resultToParams(result: GameResult, game?: EnglishGame): URLSearchParams {
  const params = new URLSearchParams({
    correct: String(result.correct),
    total: String(result.total),
  });
  if (result.time !== undefined) params.set('time', String(result.time));
  if (result.mode !== 'score') params.set('mode', result.mode);
  if (game) params.set('game', game);
  return params;
}

/** The game a results URL names, or null (left out, as in URLs from before, or unknown). */
export function gameFromParams(params: URLSearchParams): EnglishGame | null {
  const game = params.get('game');
  return ENGLISH_GAMES.find((g) => g === game) ?? null;
}

/** Whole number ≥ 0 written in plain digits and exactly representable, or null. */
function count(value: string | null): number | null {
  if (value === null || !/^\d+$/.test(value)) return null;
  const n = Number(value);
  return Number.isSafeInteger(n) ? n : null;
}

/**
 * The result in a results URL, or null when it is not one a game could
 * report (unknown mode, total 0, more correct than total, a bad time).
 */
export function resultFromParams(params: URLSearchParams): GameResult | null {
  const correct = count(params.get('correct'));
  const total = count(params.get('total'));
  const mode = (params.get('mode') ?? 'score') as ScoringMode;
  const rawTime = params.get('time');
  const time = rawTime === null ? undefined : count(rawTime);
  if (correct === null || total === null || total <= 0 || correct > total) return null;
  if (!SCORING_MODES.includes(mode) || time === null) return null;
  return time === undefined ? { correct, total, mode } : { correct, total, mode, time };
}
