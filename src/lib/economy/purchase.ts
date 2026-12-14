/**
 * The purchase pipeline (F6): every way to spend acorns is a `PurchaseKind`
 * registered in `PURCHASES` (purchases.ts), with a pure `price` (or why not)
 * and a pure `apply`. One function, `purchase`, runs any of them: the API
 * (`POST /api/shop`) stores its result, the browser shows it at once and
 * then takes the API's answer. Spending is a ledger line (`why: 'shop'`)
 * carrying the kind and its arguments, so `user:rebuild` runs `apply` again
 * (`replayPurchase`). Pure, relative imports only.
 */
import type { GradeAlbum } from '../garden/unlocks.js';
import type { NestStats } from '../nest/catalogue.js';
import { isBatchId, isOffset } from '../progress/batch.js';
import { isRecordedGrade } from '../progress/grades.js';
import type { LedgerEntry } from '../progress/files.js';
import { SPENT_KEPT, withApplied, type WalletFile } from './wallet.js';

/** What a purchase may look at besides the wallet. */
export interface PurchaseContext {
  /** ms since 1970: when it is bought (the API's time; food, `updated`). */
  now: number;
  /** The child's local day (`YYYY-MM-DD`): a spell lasts until its end. */
  day: string;
  /** The grade it is bought in (the garden a seed goes to, F6b). */
  grade: string;
  /** Learning milestones for unlocks (computed only when a kind asks). */
  stats(): NestStats;
  /**
   * A grade's album (garden areas and columns, "Garden v2"): the browser
   * counts it with the grade's content and checks before it buys; the API
   * and the rebuild have no content and leave it out (the kind then checks
   * only order, price and what is open).
   */
  album?: (grade: string) => GradeAlbum;
}

/** Why not. `reason` is the kind's own word; the shared ones are listed. */
export interface Refusal {
  reason:
    | 'unknown'
    | 'owned'
    | 'not-owned'
    | 'locked'
    | 'needs'
    | 'short'
    | 'wrong-kind'
    | 'same'
    | 'active'
    | 'plot'
    | 'full'
    | 'no-wish'
    | 'empty'
    | 'closed'
    | (string & {});
  /** `short`: acorns still to collect; `games`: games still to finish today. */
  missing?: number;
  /** `needs`: the item to buy first. */
  item?: string;
}

export type Priced = { ok: true; price: number } | ({ ok: false } & Refusal);

/**
 * One way to spend acorns. `A` is its arguments as `parse` makes them from
 * the request (untrusted JSON: check every field, refuse anything else).
 * `price` says what it costs now, or why it cannot be bought (owned, locked,
 * the same colour); the pipeline checks the balance. `apply` changes the
 * wallet without the acorns (the pipeline takes them) and must not fail
 * after `price` said yes. Both pure: the browser and the API run them alike.
 */
export interface PurchaseKind<A> {
  /** Its name in requests and the ledger (`item`, `recolor`). */
  readonly kind: string;
  /** `price` reads `ctx.stats()` (the API then reads progress.json for it). */
  readonly stats?: boolean;
  parse(args: Readonly<Record<string, unknown>>): A | null;
  price(wallet: WalletFile, args: A, ctx: PurchaseContext): Priced;
  apply(wallet: WalletFile, args: A, ctx: PurchaseContext): WalletFile;
}

/** A purchase request: `POST /api/shop` `{ id, kind, tz, grade, ...args }`. */
export interface PurchaseRequest {
  /** Made by the browser, so a purchase sent twice is paid once. */
  id: string;
  kind: string;
  /** The device's offset from UTC in minutes (the child's local day). */
  tz: number;
  /** The grade of the page it is bought on (`RECORDED_GRADES`; the garden of a seed). */
  grade: string;
  args: Record<string, unknown>;
}

export type Purchased =
  { ok: true; wallet: WalletFile; entry: LedgerEntry | null } | ({ ok: false } & Refusal);

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** The request in a body (parsed JSON), or null; the kind's own arguments are checked by `purchase`. */
export function parsePurchase(body: unknown): PurchaseRequest | null {
  if (!isRecord(body)) return null;
  const { id, kind, tz, grade, ...args } = body;
  if (!isBatchId(id) || typeof kind !== 'string' || !isOffset(tz)) return null;
  if (!isRecordedGrade(grade)) return null;
  if (Object.keys(args).length > 8) return null;
  return { id, kind, tz, grade, args };
}

/**
 * Runs one purchase on the wallet: its kind, its arguments, its price, the
 * balance. A purchase id already applied changes nothing (`entry` null).
 */
export function purchase(
  kinds: Readonly<Record<string, PurchaseKind<unknown>>>,
  wallet: WalletFile,
  request: PurchaseRequest,
  ctx: PurchaseContext,
): Purchased {
  if (wallet.applied.includes(request.id))
    return { ok: true, wallet, entry: wallet.spent?.find((e) => e.p === request.id) ?? null };
  const kind = Object.hasOwn(kinds, request.kind) ? kinds[request.kind] : undefined;
  const args = kind?.parse(request.args) ?? null;
  if (!kind || args === null) return { ok: false, reason: 'unknown' };
  const priced = kind.price(wallet, args, ctx);
  if (!priced.ok) return priced;
  if (wallet.acorns < priced.price)
    return { ok: false, reason: 'short', missing: priced.price - wallet.acorns };
  const at = new Date(ctx.now).toISOString();
  const changed = kind.apply(wallet, args, ctx);
  const entry: LedgerEntry = {
    at,
    n: -priced.price,
    why: 'shop',
    p: request.id,
    kind: request.kind,
    args: request.args,
    gr: ctx.grade,
  };
  const next: WalletFile = {
    ...changed,
    acorns: wallet.acorns - priced.price,
    applied: withApplied(wallet.applied, request.id),
    spent: [...(wallet.spent ?? []), entry].slice(-SPENT_KEPT),
    updated: at,
  };
  return { ok: true, wallet: next, entry };
}

/**
 * A stored purchase run again (`user:rebuild`): its `apply` and its acorns as
 * recorded, without the checks (they held when it was bought). An entry this
 * code cannot read changes only the acorns.
 */
export function replayPurchase(
  kinds: Readonly<Record<string, PurchaseKind<unknown>>>,
  wallet: WalletFile,
  entry: LedgerEntry,
  ctx: PurchaseContext,
): WalletFile {
  const kind = entry.kind && Object.hasOwn(kinds, entry.kind) ? kinds[entry.kind] : undefined;
  const args = kind?.parse(entry.args ?? {}) ?? null;
  const changed = kind && args !== null ? kind.apply(wallet, args, ctx) : wallet;
  return {
    ...changed,
    acorns: Math.max(0, wallet.acorns + entry.n),
    applied: entry.p ? withApplied(wallet.applied, entry.p) : wallet.applied,
  };
}
