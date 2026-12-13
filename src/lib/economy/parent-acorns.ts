/**
 * The parent's acorns (A19): in "Pro rodiče" the parent adds acorns or takes
 * some away, with an optional note. One request (`POST /api/parent/acorns`),
 * one conditional write of nest.json and a ledger line `why: 'parent'`, so
 * `user:rebuild` makes it again (`applyParentLine`). Taking never goes below
 * zero: the change is cut to the balance. The child sees additions only
 * ("Rodiče ti poslali 10 žaludů", once per device: `unseenGifts`), never a
 * removal or the note. Pure, relative imports only.
 */
import { isBatchId } from '../progress/batch.js';
import type { HistoryFile, LedgerEntry } from '../progress/files.js';
import { PARENT_ACORNS_MAX, PARENT_NOTE_MAX } from './numbers.js';
import {
  SPENT_KEPT,
  walletPart,
  withApplied,
  withPart,
  type WalletFile,
  type WalletPart,
} from './wallet.js';

export interface ParentAcornsRequest {
  /** Made by the browser, so a change sent twice counts once. */
  id: string;
  /** Acorns to add (positive) or take (negative), never 0. */
  delta: number;
  note?: string;
}

/** An addition the child is told about: when it was stored and how many. */
export interface ParentGift {
  at: string;
  n: number;
}

/** Additions kept for the child's message (the newest). */
export const GIFTS_KEPT = 10;

const isGift = (v: unknown): v is ParentGift =>
  typeof v === 'object' &&
  v !== null &&
  typeof (v as ParentGift).at === 'string' &&
  Number.isFinite(Date.parse((v as ParentGift).at)) &&
  Number.isSafeInteger((v as ParentGift).n) &&
  (v as ParentGift).n > 0;

/** The parent's additions in the wallet (`parts.parentGifts`), oldest first. */
export const PARENT_GIFTS: WalletPart<ParentGift[]> = {
  key: 'parentGifts',
  empty: () => [],
  normalize: (raw) => (Array.isArray(raw) ? raw.filter(isGift).slice(-GIFTS_KEPT) : []),
};

/** The note as kept: trimmed, inner runs of white space as one space, empty as none. */
export function cleanNote(note: string): string {
  return note.trim().replace(/\s+/g, ' ');
}

/** The request in a body (parsed JSON), or null. */
export function parseParentAcorns(body: unknown): ParentAcornsRequest | null {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return null;
  const { id, delta, note, ...rest } = body as Record<string, unknown>;
  if (Object.keys(rest).length || !isBatchId(id)) return null;
  if (typeof delta !== 'number' || !Number.isSafeInteger(delta) || delta === 0) return null;
  if (Math.abs(delta) > PARENT_ACORNS_MAX) return null;
  if (note !== undefined && typeof note !== 'string') return null;
  const kept = note === undefined ? '' : cleanNote(note);
  if (kept.length > PARENT_NOTE_MAX) return null;
  return { id, delta, ...(kept ? { note: kept } : {}) };
}

/** The acorns a change really moves: all of an addition, a removal cut to the balance. */
export const parentChange = (acorns: number, delta: number): number =>
  delta > 0 ? delta : -Math.min(-delta, acorns);

/** A parent line applied to the wallet (the API, the rebuild): acorns, and an addition for the child. */
export function applyParentLine(wallet: WalletFile, entry: LedgerEntry): WalletFile {
  const n = parentChange(wallet.acorns, entry.n);
  let next: WalletFile = {
    ...wallet,
    acorns: wallet.acorns + n,
    applied: entry.p ? withApplied(wallet.applied, entry.p) : wallet.applied,
  };
  if (n > 0)
    next = withPart(
      next,
      PARENT_GIFTS,
      [...walletPart(next, PARENT_GIFTS), { at: entry.at, n }].slice(-GIFTS_KEPT),
    );
  return next;
}

/**
 * Runs the parent's change on the wallet. A request id already applied
 * changes nothing (its line again from `spent`, so a retry after a failed
 * history write still writes it).
 */
export function parentAcorns(
  wallet: WalletFile,
  request: ParentAcornsRequest,
  now: number,
): { wallet: WalletFile; entry: LedgerEntry | null } {
  if (wallet.applied.includes(request.id))
    return { wallet, entry: wallet.spent?.find((e) => e.p === request.id) ?? null };
  const at = new Date(now).toISOString();
  const entry: LedgerEntry = {
    at,
    n: parentChange(wallet.acorns, request.delta),
    why: 'parent',
    p: request.id,
    ...(request.note ? { note: request.note } : {}),
  };
  const next = applyParentLine(wallet, entry);
  return {
    wallet: { ...next, spent: [...(wallet.spent ?? []), entry].slice(-SPENT_KEPT), updated: at },
    entry,
  };
}

/** How far back a device that never showed a gift still shows one. */
export const GIFT_NEWS_DAYS = 7;

/**
 * The acorns the parent sent that this device has not shown yet: additions
 * after `seen` (the newest one shown here), or, on a device that never
 * showed one, from the last `GIFT_NEWS_DAYS` days. 0 when none.
 */
export function unseenGifts(
  wallet: Pick<WalletFile, 'parts'>,
  seen: string | null,
  now: number,
): { acorns: number; newest: string | null } {
  const since = seen ?? new Date(now - GIFT_NEWS_DAYS * 86_400_000).toISOString();
  const fresh = walletPart(wallet, PARENT_GIFTS).filter((g) => g.at > since);
  return {
    acorns: fresh.reduce((sum, g) => sum + g.n, 0),
    newest: fresh.length ? fresh.at(-1)!.at : null,
  };
}

/** The parent's changes in the loaded history days, newest first (the parent view's list). */
export function parentLines(histories: readonly HistoryFile[]): LedgerEntry[] {
  return histories
    .flatMap((h) => (h.ledger ?? []).filter((e) => e.why === 'parent'))
    .sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
}
