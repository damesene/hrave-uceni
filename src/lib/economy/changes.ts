/**
 * Free changes (F6b): moving or pulling out a plant, picking fruit, giving
 * fruit to the owl. Each is a `PurchaseKind` with price 0 (one file each in
 * kinds/, strict `parse`, the same `apply` everywhere), registered here
 * instead of in `PURCHASES`: a free change never makes a request of its own.
 * It rides with the next results batch (`ResultsBatch.changes`, in the order
 * made), like the nest's arrangement (A2), and becomes a `change` line of the
 * ledger, so `user:rebuild` makes the garden again. A change that no longer
 * fits (the plot emptied meanwhile) changes nothing. Pure, relative imports
 * only (no runtime import of batch.ts, which imports this).
 */
import type { LedgerEntry } from '../progress/files.js';
import { isRecordedGrade } from '../progress/grades.js';
import { giveFruitChange } from './kinds/give-fruit.js';
import { harvestChange } from './kinds/harvest.js';
import { movePlantChange } from './kinds/move-plant.js';
import { removePlantChange } from './kinds/remove-plant.js';
import type { PurchaseContext, PurchaseKind } from './purchase.js';
import type { WalletFile } from './wallet.js';

export const FREE_CHANGES: Readonly<Record<string, PurchaseKind<unknown>>> = {
  [movePlantChange.kind]: movePlantChange,
  [removePlantChange.kind]: removePlantChange,
  [harvestChange.kind]: harvestChange,
  [giveFruitChange.kind]: giveFruitChange,
};

/**
 * One free change as it rides in a batch:
 * `{ kind: 'move-plant', grade: '1', args: { from: 0, to: 4 } }`; `grade` is
 * the garden's (the grade whose page made it).
 */
export interface Change {
  kind: string;
  grade: string;
  args: Record<string, unknown>;
}

/** Changes in one batch, at most. */
export const MAX_CHANGES = 50;

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** A change from a batch (parsed JSON), or null when it is not one a kind takes. */
export function parseChange(value: unknown): Change | null {
  if (!isRecord(value) || Object.keys(value).some((k) => !['kind', 'grade', 'args'].includes(k)))
    return null;
  const { kind, grade, args } = value;
  if (typeof kind !== 'string' || !Object.hasOwn(FREE_CHANGES, kind) || !isRecord(args))
    return null;
  if (!isRecordedGrade(grade)) return null;
  return FREE_CHANGES[kind].parse(args) === null ? null : { kind, grade, args: { ...args } };
}

/**
 * The wallet after a `change` line: its kind's `apply`, if its `price` still
 * says yes (0); otherwise as it was.
 */
export function applyChange(wallet: WalletFile, line: LedgerEntry): WalletFile {
  const kind = line.kind && Object.hasOwn(FREE_CHANGES, line.kind) ? FREE_CHANGES[line.kind] : null;
  const args = kind?.parse(line.args ?? {}) ?? null;
  if (!kind || args === null || line.gr === undefined) return wallet;
  const at = Date.parse(line.at);
  const ctx: PurchaseContext = {
    now: at,
    day: line.at.slice(0, 10),
    grade: line.gr,
    stats: () => ({ knownWords: 0, knownFacts: 0, games: 0, stickers: 0 }),
  };
  const priced = kind.price(wallet, args, ctx);
  return priced.ok && priced.price === 0 ? kind.apply(wallet, args, ctx) : wallet;
}
