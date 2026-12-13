/**
 * The acorn ledger in the history (F6): the account's day files keep the lines
 * of that day (`HistoryFile.ledger`), the wallet (nest.json) the sums. The
 * API writes the lines with the games they belong to, or the purchase; a
 * request sent twice adds nothing twice (`addLedger`). `rebuildWallet` makes
 * nest.json again from the history (`pnpm user:rebuild`). Pure.
 */
import { localDayAt } from './days.js';
import type { HistoryFile, LedgerEntry } from '../progress/files.js';
import { applyEarnings } from './earn.js';
import { applyParentLine } from './parent-acorns.js';
import { PURCHASES } from './purchases.js';
import { replayPurchase } from './purchase.js';
import { emptyWallet, type WalletFile } from './wallet.js';

/** A line's identity: the same line from a request sent again is the same. */
const lineKey = (e: LedgerEntry): string =>
  `${e.why}|${e.b ?? ''}|${e.p ?? ''}|${e.game ?? ''}|${e.ch ?? ''}|${e.i ?? ''}`;

/** The history day with `entries` added (those it has already are left out). */
export function addLedger(history: HistoryFile, entries: readonly LedgerEntry[]): HistoryFile {
  if (!entries.length) return history;
  const ledger = history.ledger ?? [];
  const have = new Set(ledger.map(lineKey));
  const fresh = entries.filter((e) => !have.has(lineKey(e)));
  return fresh.length ? { ...history, ledger: [...ledger, ...fresh] } : history;
}

/** The lines of a batch or a purchase in the given days (`b` or `p`). */
export const linesOf = (histories: readonly HistoryFile[], id: string): LedgerEntry[] =>
  histories.flatMap((h) => (h.ledger ?? []).filter((e) => e.b === id || e.p === id));

/**
 * nest.json made again from the ledger of the history: the lines in
 * the order stored (by `at`; a tie keeps the files' order), earnings summed
 * per batch (the garden, feeder and wishes ticked by its games and its free
 * changes applied, as the API did), purchases run again, the parent's
 * acorns added or taken again. What the owl wears
 * is not in the ledger: every bought thing is put on as it was bought, the
 * latest in each slot. Stats are not checked again (the purchase was allowed
 * when made).
 */
export function rebuildWallet(histories: readonly HistoryFile[], now: string): WalletFile {
  const lines = histories
    .flatMap((h) => h.ledger ?? [])
    .map((e, i) => ({ e, i }))
    .sort((a, b) => (a.e.at < b.e.at ? -1 : a.e.at > b.e.at ? 1 : a.i - b.i))
    .map(({ e }) => e);
  let wallet = emptyWallet(now);
  const stats = () => ({ knownWords: 0, knownFacts: 0, games: 0, stickers: 0 });
  for (let i = 0; i < lines.length; i++) {
    const e = lines[i];
    if (e.why === 'shop') {
      const at = Date.parse(e.at);
      wallet = replayPurchase(PURCHASES, wallet, e, {
        now: at,
        // A spell bought then: kept for the UTC day it was bought (only the
        // current day's spell shows, so a rebuild never revives an old one).
        day: localDayAt(at),
        grade: e.gr ?? '',
        stats,
      });
      continue;
    }
    if (e.why === 'parent') {
      wallet = applyParentLine(wallet, e);
      continue;
    }
    // A batch's lines together, as the API applied them.
    const batch = e.b ?? `line-${i}`;
    const group: LedgerEntry[] = [e];
    while (i + 1 < lines.length && lines[i + 1].why !== 'shop' && lines[i + 1].b === e.b && e.b)
      group.push(lines[++i]);
    wallet = applyEarnings(wallet, group, batch, e.at);
  }
  return { ...wallet, updated: now };
}
