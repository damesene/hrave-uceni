/**
 * The parent view's API (accounts plan, A5, A19, F3). Every call needs the
 * child's session cookie; the month and the item changes also need the
 * parent token that `POST /api/parent/unlock` gives (after the PIN, or at
 * once when the account has none), so the PIN is derived once per visit.
 *
 * - `POST /api/parent/unlock` `{ pin? }`: the token, valid 30 minutes.
 * - `GET /api/parent?month=YYYY-MM[&progress=1]`: the month's history days
 *   (every grade: the account has one history) and, with `progress=1`,
 *   progress.json, as stored (a bundle, see
 *   `src/lib/progress/bundle.ts`): the API parses none of it, so its CPU stays
 *   flat however heavy the month. R2 reads: user.json, history/index.json,
 *   progress.json and one per day played that month (at most 34).
 * - `POST /api/parent/items` `{ items, action }`: `known` or `reset` for
 *   1 to 100 items at once, written to progress.json and kept in the day's history (so
 *   `user:rebuild` makes it again), each with a conditional write.
 * - `POST /api/parent/acorns` `{ id, delta, note? }`: acorns added or taken
 *   (never below zero), a conditional write of nest.json and a ledger line
 *   `why: 'parent'` in the day's history; answers the wallet as stored.
 */
import { addLedger } from '../../src/lib/economy/ledger.js';
import { parentAcorns, parseParentAcorns } from '../../src/lib/economy/parent-acorns.js';
import { emptyWallet, parseWallet, walletKey } from '../../src/lib/economy/wallet.js';
import { addParentAction, applyParentActions } from '../../src/lib/progress/apply.js';
import { dayOf } from '../../src/lib/progress/batch.js';
import { MONTH_PATTERN, bundleHead } from '../../src/lib/progress/bundle.js';
import {
  PARENT_ACTIONS,
  emptyHistory,
  emptyIndex,
  emptyProgress,
  historyIndexKey,
  historyKey,
  parseHistory,
  parseIndex,
  parseProgress,
  parseUser,
  progressKey,
  userKey,
  type ParentAction,
  type LedgerEntry,
  type ParentActionKind,
  type UserFile,
} from '../../src/lib/progress/files.js';
import { isItemKey } from '../../src/lib/progress/items.js';
import { sessionUser, waitHeaders } from './accounts.js';
import { error, foreign, guarded, json, readJson, type Context, type Handler } from './http.js';
import { readBytes, readFile, updateFile, writeFile, type StoredBytes } from './store.js';
import { verifyPassword } from './password.js';
import { clearedCookie, PARENT_TOKEN_HEADER, PARENT_TOKEN_MINUTES } from './session.js';
import { readParentToken, signParentToken } from './session.js';

/** Wrong PINs within `PIN_FAILURES_FORGOTTEN_MS` before a wait. */
export const PIN_FAILURES_BEFORE_WAIT = 5;
/**
 * The wait after that many, from the last try. A minute, longer than the
 * login's 30 s: a PIN has only 10,000 values (5 tries a minute: about 17
 * hours to try half of them by hand).
 */
export const PIN_WAIT_SECONDS = 60;
export const PIN_FAILURES_FORGOTTEN_MS = 15 * 60_000;
export const PIN_PATTERN = /^[0-9]{4}$/;
const MAX_BODY_BYTES = 256;
/** Items one change may name ("Umí to" for a whole unit is one request). */
export const MAX_CHANGE_ITEMS = 100;
/** 100 keys of at most 64 characters, quoted, plus the rest. */
const MAX_CHANGE_BYTES = 8 * 1024;
/** An id, a number and a note of at most 60 characters (4 bytes each at worst). */
const MAX_ACORNS_BYTES = 1024;

/** Wrong PINs that still count: forgotten 15 minutes after the last try. */
export function recentPinFailures(user: UserFile, now: number): number {
  if (!user.lastPinAttempt) return 0;
  return now - Date.parse(user.lastPinAttempt) < PIN_FAILURES_FORGOTTEN_MS
    ? (user.failedPins ?? 0)
    : 0;
}

/**
 * `POST /api/parent/unlock` `{ pin? }`. Without a PIN in user.json the token
 * comes at once (the "Pro rodiče" step). With one, the try is claimed in
 * user.json (`failedPins` + 1, a conditional write) before the PIN is
 * derived, as the login does: parallel guesses take turns, a lost race is a
 * 429 without deriving; from 5 wrong PINs the next waits a minute. Answers
 * 403 `pin` (a PIN is needed: none given), `wrong-pin`, or the token.
 */
export const parentUnlock: Handler = (request, ctx) =>
  guarded(ctx, async () => {
    const { now } = ctx;
    if (foreign(request)) return error(403, 'origin');
    const session = await sessionUser(request, ctx);
    if (!session) return error(401, 'logged-out', { 'set-cookie': clearedCookie() });
    const body = await readJson(request, MAX_BODY_BYTES);
    const pin =
      typeof body === 'object' && body !== null ? (body as Record<string, unknown>).pin : undefined;
    const { folder, user, version } = session;
    const key = userKey(folder);
    if (user.pin !== null) {
      if (pin === undefined) return error(403, 'pin');
      if (typeof pin !== 'string' || !PIN_PATTERN.test(pin)) return error(403, 'wrong-pin');
      const failures = recentPinFailures(user, now);
      if (failures >= PIN_FAILURES_BEFORE_WAIT) {
        const until = Date.parse(user.lastPinAttempt!) + PIN_WAIT_SECONDS * 1000;
        if (until > now) return error(429, 'wait', waitHeaders(Math.ceil((until - now) / 1000)));
      }
      const claimed: UserFile = {
        ...user,
        failedPins: failures + 1,
        lastPinAttempt: new Date(now).toISOString(),
      };
      const claimedVersion = await writeFile(ctx.store, key, claimed, version);
      if (claimedVersion === null) return error(429, 'wait', waitHeaders(1));
      if (!(await verifyPassword(pin, user.pin))) return error(403, 'wrong-pin');
      const reset: UserFile = { ...claimed, failedPins: 0, lastPinAttempt: null };
      if ((await writeFile(ctx.store, key, reset, claimedVersion)) === null) {
        await updateFile(
          ctx.store,
          key,
          parseUser,
          () => reset,
          (u) => ({ ...u, failedPins: 0, lastPinAttempt: null }),
        );
      }
    }
    const expires = now + PARENT_TOKEN_MINUTES * 60_000;
    const token = await signParentToken(
      { user: folder, version: user.sessionVersion, expires, pin: user.pinVersion ?? 0 },
      ctx.secrets.sessionKey,
    );
    return json({ token, expires: new Date(expires).toISOString() });
  });

/**
 * The session's user when the request also carries a parent token of the
 * same user and session version; otherwise the answer to send (401 logged
 * out, 403 `locked`).
 */
async function parentUser(
  request: Request,
  ctx: Context,
): Promise<{ folder: string; user: UserFile } | Response> {
  const session = await sessionUser(request, ctx);
  if (!session) return error(401, 'logged-out', { 'set-cookie': clearedCookie() });
  const value = request.headers.get(PARENT_TOKEN_HEADER);
  const token = value ? await readParentToken(value, ctx.secrets.sessionKey, ctx.now) : null;
  // Bound to the session's user and version and to the PIN it was made under:
  // a new or removed PIN (`pnpm user:pin` raises pinVersion) ends it at once.
  if (
    !token ||
    token.user !== session.folder ||
    token.version !== session.user.sessionVersion ||
    token.pin !== (session.user.pinVersion ?? 0)
  )
    return error(403, 'locked');
  return { folder: session.folder, user: session.user };
}

/**
 * The bundle as a stream: the header line, then each file's bytes piped as
 * the store gives them (R2: the runtime moves them; nothing is read into a
 * string, parsed or copied here).
 */
function bundleStream(
  ctx: Context,
  head: Uint8Array,
  files: readonly StoredBytes[],
): ReadableStream {
  const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
  void (async () => {
    try {
      const writer = writable.getWriter();
      await writer.write(head);
      writer.releaseLock();
      for (const file of files) await file.body.pipeTo(writable, { preventClose: true });
      await writable.close();
    } catch (e) {
      ctx.log.error('[api] parent month stream', e);
      await writable.abort(e).catch(() => {});
    }
  })();
  return readable;
}

/** `GET /api/parent?month=YYYY-MM[&progress=1]`: the month as stored, unparsed. */
export const parentMonth: Handler = (request, ctx) =>
  guarded(ctx, async () => {
    const auth = await parentUser(request, ctx);
    if (auth instanceof Response) return auth;
    const url = new URL(request.url);
    const month = url.searchParams.get('month') ?? '';
    if (!MONTH_PATTERN.test(month)) return error(400, 'bad-request');
    const withProgress = url.searchParams.get('progress') === '1';
    const index = await readFile(ctx.store, historyIndexKey(auth.folder), parseIndex);
    const days = index?.value.days ?? [];
    const inMonth = days.filter((d) => d.startsWith(`${month}-`));
    // In parallel: storage waits are not CPU; Workers queue more than 6 at a time.
    const names = [...(withProgress ? ['progress'] : []), ...inMonth];
    const objects = await Promise.all(
      names.map((name) =>
        readBytes(
          ctx.store,
          name === 'progress' ? progressKey(auth.folder) : historyKey(auth.folder, name),
        ),
      ),
    );
    // A day listed without a file (its write failed after the index's): nothing to show.
    const found = names
      .map((name, i) => ({ name, object: objects[i] }))
      .filter((p): p is { name: string; object: StoredBytes } => p.object !== null);
    const head = bundleHead(
      { version: 1, month, days },
      found.map((p) => ({ name: p.name, bytes: p.object.size })),
    );
    return new Response(
      bundleStream(
        ctx,
        head,
        found.map((p) => p.object),
      ),
      {
        headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
      },
    );
  });

/**
 * `POST /api/parent/items` `{ items, action }`: the parent marks 1 to
 * `MAX_CHANGE_ITEMS` items known or resets them (all valid and different, or
 * nothing happens). Kept in the day's history first (index, then the day),
 * then progress.json, each one conditional write for all items, retried as a
 * results batch is. Answers the actions stored and each item as it is now.
 */
export const parentItems: Handler = (request, ctx) =>
  guarded(ctx, async () => {
    const { now } = ctx;
    if (foreign(request)) return error(403, 'origin');
    const auth = await parentUser(request, ctx);
    if (auth instanceof Response) return auth;
    const body = await readJson(request, MAX_CHANGE_BYTES);
    if (typeof body !== 'object' || body === null) return error(400, 'bad-request');
    const { items, action: kind } = body as Record<string, unknown>;
    if (
      !Array.isArray(items) ||
      items.length === 0 ||
      items.length > MAX_CHANGE_ITEMS ||
      !items.every(isItemKey) ||
      new Set(items).size !== items.length ||
      !PARENT_ACTIONS.includes(kind as ParentActionKind)
    )
      return error(400, 'bad-request');
    const at = new Date(now).toISOString();
    const actions: ParentAction[] = items.map((item) => ({
      item,
      action: kind as ParentActionKind,
      at,
    }));
    const day = dayOf(at);
    const { folder } = auth;
    await updateFile(ctx.store, historyIndexKey(folder), parseIndex, emptyIndex, (index) =>
      index.days.includes(day) ? index : { ...index, days: [...index.days, day].sort() },
    );
    await updateFile(
      ctx.store,
      historyKey(folder, day),
      parseHistory,
      () => emptyHistory(day),
      (history) => actions.reduce(addParentAction, history),
    );
    const { value } = await updateFile(
      ctx.store,
      progressKey(folder),
      parseProgress,
      () => emptyProgress(at),
      (p) => applyParentActions(p, actions),
    );
    // Each item as it is now (null: not there, after a reset or when the
    // file was full), so the app shows what was stored, not its own guess.
    const stored = Object.fromEntries(items.map((item) => [item, value.items[item] ?? null]));
    return json({ actions, items: stored });
  });

/**
 * `POST /api/parent/acorns` `{ id, delta, note? }`: the parent adds acorns
 * (`delta` > 0) or takes some (< 0, cut to the balance), A19. One conditional
 * write of nest.json (retried), then the ledger line in today's history (UTC),
 * so `user:rebuild` makes it again; the same id again changes nothing and
 * writes its line again if that write had failed. Answers `{ wallet, n }`:
 * the wallet as stored and the acorns the change moved.
 */
export const parentAcornsChange: Handler = (request, ctx) =>
  guarded(ctx, async () => {
    const { now } = ctx;
    if (foreign(request)) return error(403, 'origin');
    const auth = await parentUser(request, ctx);
    if (auth instanceof Response) return auth;
    const req = parseParentAcorns(await readJson(request, MAX_ACORNS_BYTES));
    if (!req) return error(400, 'bad-request');
    const { folder } = auth;
    const stamp = new Date(now).toISOString();
    let line: LedgerEntry | null = null;
    const { value: wallet } = await updateFile(
      ctx.store,
      walletKey(folder),
      parseWallet,
      () => emptyWallet(stamp),
      (w) => {
        const done = parentAcorns(w, req, now);
        line = done.entry;
        return done.wallet;
      },
    );
    const written = line as LedgerEntry | null;
    if (written) {
      const day = dayOf(written.at);
      await updateFile(ctx.store, historyIndexKey(folder), parseIndex, emptyIndex, (index) =>
        index.days.includes(day) ? index : { ...index, days: [...index.days, day].sort() },
      );
      await updateFile(
        ctx.store,
        historyKey(folder, day),
        parseHistory,
        () => emptyHistory(day),
        (history) => addLedger(history, [written]),
      );
    }
    return json({ wallet, n: written?.n ?? 0 });
  });
