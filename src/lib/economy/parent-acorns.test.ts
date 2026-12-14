import { describe, expect, it } from 'vitest';
import { emptyHistory, isLedgerEntry } from '../progress/files.js';
import { addLedger, rebuildWallet } from './ledger.js';
import { PARENT_ACORNS_MAX, PARENT_NOTE_MAX } from './numbers.js';
import {
  GIFTS_KEPT,
  PARENT_GIFTS,
  parentAcorns,
  parentLines,
  parseParentAcorns,
  unseenGifts,
} from './parent-acorns.js';
import { ISO, NOW, wallet } from './test-helpers.js';
import { parseWallet, walletPart } from './wallet.js';

const ID = 'req-0001-parent';

describe("the parent's acorns (A19)", () => {
  it('reads a request strictly: a whole number, not 0, within the limit, a short note', () => {
    expect(parseParentAcorns({ id: ID, delta: 10 })).toEqual({ id: ID, delta: 10 });
    expect(parseParentAcorns({ id: ID, delta: -5, note: '  za   úklid ' })).toEqual({
      id: ID,
      delta: -5,
      note: 'za úklid',
    });
    expect(parseParentAcorns({ id: ID, delta: 3, note: '   ' })).toEqual({ id: ID, delta: 3 });
    for (const bad of [
      null,
      [],
      { id: ID },
      { id: ID, delta: 0 },
      { id: ID, delta: 1.5 },
      { id: ID, delta: '10' },
      { id: ID, delta: PARENT_ACORNS_MAX + 1 },
      { id: ID, delta: -PARENT_ACORNS_MAX - 1 },
      { id: ID, delta: 1, note: 5 },
      { id: ID, delta: 1, note: 'x'.repeat(PARENT_NOTE_MAX + 1) },
      { id: ID, delta: 1, extra: true },
      { id: 'x', delta: 1 },
    ])
      expect(parseParentAcorns(bad), JSON.stringify(bad)).toBeNull();
    expect(parseParentAcorns({ id: ID, delta: PARENT_ACORNS_MAX })).not.toBeNull();
  });

  it('adds acorns with a ledger line and a gift for the child', () => {
    const r = parentAcorns(wallet({ acorns: 43 }), { id: ID, delta: 10, note: 'za úklid' }, NOW);
    expect(r.wallet.acorns).toBe(53);
    expect(r.entry).toEqual({ at: ISO, n: 10, why: 'parent', p: ID, note: 'za úklid' });
    expect(isLedgerEntry(r.entry)).toBe(true);
    expect(walletPart(r.wallet, PARENT_GIFTS)).toEqual([{ at: ISO, n: 10 }]);
    expect(r.wallet.applied).toContain(ID);
    // The file stays valid with the new part.
    expect(parseWallet(JSON.parse(JSON.stringify(r.wallet)))).toEqual(r.wallet);
  });

  it('takes acorns, never below zero, and tells the child nothing', () => {
    const r = parentAcorns(wallet({ acorns: 43 }), { id: ID, delta: -5 }, NOW);
    expect(r.wallet.acorns).toBe(38);
    expect(r.entry?.n).toBe(-5);
    expect(walletPart(r.wallet, PARENT_GIFTS)).toEqual([]);
    const all = parentAcorns(wallet({ acorns: 3 }), { id: ID, delta: -50 }, NOW);
    expect(all.wallet.acorns).toBe(0);
    expect(all.entry?.n).toBe(-3);
  });

  it('counts a request sent twice once, and gives its line again', () => {
    const first = parentAcorns(wallet({ acorns: 1 }), { id: ID, delta: 4 }, NOW);
    const again = parentAcorns(first.wallet, { id: ID, delta: 4 }, NOW + 1000);
    expect(again.wallet).toBe(first.wallet);
    expect(again.entry).toEqual(first.entry);
  });

  it('is rebuilt from the ledger: the same acorns and gifts', () => {
    let w = wallet({ acorns: 0 });
    let h = emptyHistory('2026-12-13');
    const changes = [
      { id: 'req-0001-a', delta: 10 },
      { id: 'req-0002-b', delta: -4, note: 'zlobil' },
      { id: 'req-0003-c', delta: -20 },
      { id: 'req-0004-d', delta: 7 },
    ];
    changes.forEach((c, i) => {
      const r = parentAcorns(w, c, NOW + i * 60_000);
      w = r.wallet;
      h = addLedger(h, [r.entry!]);
    });
    expect(w.acorns).toBe(7);
    const rebuilt = rebuildWallet([h], ISO);
    expect(rebuilt.acorns).toBe(w.acorns);
    expect(walletPart(rebuilt, PARENT_GIFTS)).toEqual(walletPart(w, PARENT_GIFTS));
    expect(rebuilt.applied).toEqual(w.applied);
  });

  it('keeps the newest gifts only', () => {
    let w = wallet();
    for (let i = 0; i < GIFTS_KEPT + 3; i++)
      w = parentAcorns(w, { id: `req-${1000 + i}-x`, delta: i + 1 }, NOW + i * 1000).wallet;
    const gifts = walletPart(w, PARENT_GIFTS);
    expect(gifts).toHaveLength(GIFTS_KEPT);
    expect(gifts.at(-1)?.n).toBe(GIFTS_KEPT + 3);
  });

  it('shows the child the additions not shown yet on this device', () => {
    const at = (min: number) => new Date(NOW + min * 60_000).toISOString();
    const w = wallet({
      parts: {
        parentGifts: [
          { at: new Date(NOW - 10 * 86_400_000).toISOString(), n: 50 },
          { at: at(1), n: 10 },
          { at: at(2), n: 5 },
        ],
      },
    });
    // Never shown here: the last 7 days only.
    expect(unseenGifts(w, null, NOW + 3 * 60_000)).toEqual({ acorns: 15, newest: at(2) });
    expect(unseenGifts(w, at(1), NOW)).toEqual({ acorns: 5, newest: at(2) });
    expect(unseenGifts(w, at(2), NOW)).toEqual({ acorns: 0, newest: null });
    expect(unseenGifts(wallet(), null, NOW)).toEqual({ acorns: 0, newest: null });
    // A broken part shows nothing.
    expect(unseenGifts(wallet({ parts: { parentGifts: 'x' } }), null, NOW).acorns).toBe(0);
  });

  it("lists the parent's changes of the loaded days, newest first", () => {
    const a = { at: '2026-12-12T08:00:00.000Z', n: 5, why: 'parent' as const, p: 'req-0001-a' };
    const b = { at: '2026-12-13T08:00:00.000Z', n: -2, why: 'parent' as const, p: 'req-0002-b' };
    const game = { at: '2026-12-13T09:00:00.000Z', n: 1, why: 'game' as const, b: 'b1' };
    const days = [
      { ...emptyHistory('2026-12-12'), ledger: [a] },
      { ...emptyHistory('2026-12-13'), ledger: [game, b] },
    ];
    expect(parentLines(days)).toEqual([b, a]);
  });
});
