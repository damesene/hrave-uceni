/**
 * The shop's API (F6): `POST /api/shop` `{ id, kind, tz, ...args }`, one
 * request per purchase. Any purchase kind registered in
 * src/lib/economy/purchases.ts, run by the same pure pipeline the browser
 * runs (`purchase`), against the account's wallet (`users/<login>/nest.json`,
 * a conditional write). The ledger line goes into the day's history of the
 * account's grade (so `user:rebuild` makes the wallet again). Answers the
 * wallet as stored, 409 with the reason (and the wallet) when it cannot be
 * bought, 400 for a request that is not one.
 */
import { localDayAt } from '../../src/lib/economy/days.js';
import { addLedger } from '../../src/lib/economy/ledger.js';
import { purchase, parsePurchase, type Refusal } from '../../src/lib/economy/purchase.js';
import { PURCHASES } from '../../src/lib/economy/purchases.js';
import { nestStats } from '../../src/lib/economy/stats.js';
import { emptyWallet, parseWallet, walletKey } from '../../src/lib/economy/wallet.js';
import { dayOf } from '../../src/lib/progress/batch.js';
import {
  emptyHistory,
  emptyIndex,
  historyIndexKey,
  historyKey,
  parseHistory,
  parseIndex,
  parseProgress,
  progressKey,
  type LedgerEntry,
} from '../../src/lib/progress/files.js';
import { sessionUser } from './accounts.js';
import { error, foreign, guarded, json, readJson, type Handler } from './http.js';
import { clearedCookie } from './session.js';
import { readFile, updateFile } from './store.js';

const MAX_SHOP_BYTES = 1024;

export const shop: Handler = (request, ctx) =>
  guarded(ctx, async () => {
    const { now } = ctx;
    if (foreign(request)) return error(403, 'origin');
    const session = await sessionUser(request, ctx);
    if (!session) return error(401, 'logged-out', { 'set-cookie': clearedCookie() });
    const req = parsePurchase(await readJson(request, MAX_SHOP_BYTES));
    if (!req) return error(400, 'bad-request');
    const { folder, user } = session;
    const stamp = new Date(now).toISOString();
    // Only a kind that unlocks by learning reads the progress.
    const progress = PURCHASES[req.kind]?.stats
      ? ((await readFile(ctx.store, progressKey(folder, user.grade), parseProgress))?.value ?? null)
      : null;
    let refused: Refusal | null = null;
    let line: LedgerEntry | null = null;
    const { value: wallet } = await updateFile(
      ctx.store,
      walletKey(folder),
      parseWallet,
      () => emptyWallet(stamp),
      (w) => {
        const done = purchase(PURCHASES, w, req, {
          now,
          day: localDayAt(now, req.tz),
          stats: () => nestStats(progress, w, now),
        });
        refused = done.ok ? null : done;
        line = done.ok ? done.entry : null;
        return done.ok ? done.wallet : w;
      },
    );
    if (refused) return json({ error: 'refused', ...(refused as Refusal), wallet }, 409);
    if (line) await writeLine(ctx, folder, user.grade, line);
    return json({ wallet });
  });

/** The purchase's line in today's history (UTC) of the account's grade; again is harmless. */
async function writeLine(
  ctx: Parameters<Handler>[1],
  folder: string,
  grade: string,
  line: LedgerEntry,
): Promise<void> {
  const day = dayOf(line.at);
  await updateFile(ctx.store, historyIndexKey(folder, grade), parseIndex, emptyIndex, (index) =>
    index.days.includes(day) ? index : { ...index, days: [...index.days, day].sort() },
  );
  await updateFile(
    ctx.store,
    historyKey(folder, grade, day),
    parseHistory,
    () => emptyHistory(day),
    (history) => addLedger(history, [line]),
  );
}
