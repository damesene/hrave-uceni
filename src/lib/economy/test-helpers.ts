/** Shared builders for the economy's unit tests (not imported by the app). */
import type { BatchGame, ResultsBatch } from '../progress/batch.js';
import { emptyProgress, type ProgressFile } from '../progress/files.js';
import { emptyWallet, type WalletFile } from './wallet.js';

export const NOW = Date.parse('2026-12-13T10:00:00.000Z');
export const ISO = new Date(NOW).toISOString();

let n = 0;
/** A finished Quiz with `right` of `total` answered right on fresh items. */
export function quiz(over: Partial<BatchGame> = {}, right = 1, total = 2): BatchGame {
  const id = over.id ?? `game-${String(++n).padStart(4, '0')}`;
  const started = over.started ?? '2026-12-13T09:50:00.000Z';
  return {
    id,
    game: 'english:quiz',
    grade: '2',
    started,
    finished: true,
    result: { correct: right, total, mode: 'score' },
    seconds: 40,
    answers: Array.from({ length: total }, (_, i) => ({
      item: `en:w${id}-${i}:cs-en`,
      right: i < right,
      at: started,
    })),
    practised: [],
    tz: 60,
    ...over,
  };
}

export const batchOf = (id: string, ...games: BatchGame[]): ResultsBatch => ({
  version: 1,
  id,
  games,
});

export const progress = (over: Partial<ProgressFile> = {}): ProgressFile => ({
  ...emptyProgress(ISO),
  ...over,
});

export const wallet = (over: Partial<WalletFile> = {}): WalletFile => ({
  ...emptyWallet(ISO),
  ...over,
});
