/**
 * What unlocks things in the shop (F6): known words and facts and album
 * stickers of the whole account (progress.json, every grade), games finished
 * (the wallet). The browser and the API compute them alike. Pure.
 */
import type { GradeAlbum } from '../garden/unlocks.js';
import type { NestStats } from '../nest/catalogue.js';
import { MAX_LEVEL } from '../progress/apply.js';
import { stickerOf } from '../progress/album.js';
import type { ProgressFile } from '../progress/files.js';
import { subjectCounts } from '../progress/summary.js';
import { localDayAt } from './days.js';
import type { PurchaseContext } from './purchase.js';
import type { WalletFile } from './wallet.js';

/**
 * Album stickers reached (A14): a sticker once an item of it reached "umím"
 * (its mark `s` 2 or 3, or level 4 from before the mark). Counted without
 * the content, so the API can count them too.
 */
export function stickersReached(progress: Pick<ProgressFile, 'items'>): number {
  const reached = new Set<string>();
  // Keys, then each value: much faster than `Object.entries` over thousands of items.
  for (const key of Object.keys(progress.items)) {
    const item = progress.items[key];
    const yes = item.s === 2 || item.s === 3 || item.l === MAX_LEVEL;
    const sticker = yes ? stickerOf(key) : null;
    if (sticker) reached.add(sticker);
  }
  return reached.size;
}

export function nestStats(
  progress: Pick<ProgressFile, 'items'> | null,
  wallet: Pick<WalletFile, 'games'>,
  now: number,
): NestStats {
  if (!progress) return { knownWords: 0, knownFacts: 0, games: wallet.games, stickers: 0 };
  const counts = subjectCounts(progress, now);
  return {
    knownWords: counts.english.known,
    knownFacts: counts.math.known,
    games: wallet.games,
    stickers: stickersReached(progress),
  };
}

/**
 * What a purchase may look at (`PurchaseContext`), built the same way by the
 * API, the browser's optimistic purchase and the e2e fake: the time, the
 * child's local day from the request's offset, the grade it is bought in,
 * the stats only when asked; the album of a grade only in the browser.
 */
export function purchaseContext(
  now: number,
  tz: number,
  grade: string,
  progress: Pick<ProgressFile, 'items'> | null,
  wallet: WalletFile,
  album?: (grade: string) => GradeAlbum,
): PurchaseContext {
  // Counted once: a kind's `price` and `apply` may both ask, over the same files.
  let stats: NestStats | null = null;
  const ctx: PurchaseContext = {
    now,
    day: localDayAt(now, tz),
    grade,
    stats: () => (stats ??= nestStats(progress, wallet, now)),
  };
  if (album) ctx.album = album;
  return ctx;
}
