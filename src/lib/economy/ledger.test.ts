import { describe, expect, it } from 'vitest';
import { emptyHistory, type HistoryFile, type LedgerEntry } from '../progress/files.js';
import { applyEarnings, earnBatch } from './earn.js';
import { addLedger, linesOf, rebuildWallet } from './ledger.js';
import { purchase } from './purchase.js';
import { PURCHASES } from './purchases.js';
import { batchOf, ISO, NOW, progress, quiz, wallet } from './test-helpers.js';
import { parseWallet, type WalletFile } from './wallet.js';

describe('the acorn ledger (F6)', () => {
  it('adds a line once, however often the same request comes', () => {
    const line: LedgerEntry = { at: ISO, n: 2, why: 'game', game: 'g1', b: 'b1', d: '2026-12-13' };
    const h = addLedger(emptyHistory('2026-12-13'), [line]);
    expect(h.ledger).toEqual([line]);
    expect(addLedger(h, [{ ...line, at: '2026-12-13T11:00:00.000Z' }])).toBe(h);
    expect(addLedger(h, [])).toBe(h);
    expect(linesOf([h], 'b1')).toEqual([line]);
  });

  it('rebuilds the wallet the API stored: earnings, purchases, games, owned things', () => {
    // What the API does for two batches and two purchases, its history kept.
    let w: WalletFile = wallet();
    let p = progress();
    const history: HistoryFile = emptyHistory('2026-12-13');
    let h = history;
    const games = [
      quiz({ id: 'game-r1' }, 2, 2),
      quiz({ id: 'game-r2' }, 1, 2),
      quiz({ id: 'game-r3' }, 2, 2),
    ];
    games.forEach((game, i) => {
      const now = NOW + i * 60_000;
      const at = new Date(now).toISOString();
      const id = `batch-r${i}`;
      const r = earnBatch({
        wallet: w,
        progress: p,
        batch: batchOf(id, game),
        now,
        login: 'anicka',
        grade: '2',
      });
      p = r.progress;
      h = addLedger(h, r.entries);
      w = applyEarnings(w, linesOf([h], id), id, at);
    });
    for (const [i, [kind, args]] of (
      [
        ['item', { item: 'bow' }],
        ['recolor', { item: 'bow', hue: 3 }],
      ] as const
    ).entries()) {
      const now = NOW + (10 + i) * 60_000;
      const r = purchase(
        PURCHASES,
        w,
        { id: `buy-00000${i}`, kind, tz: 60, args },
        {
          now,
          day: '2026-12-13',
          grade: '2',
          stats: () => ({ knownWords: 0, knownFacts: 0, games: 0, stickers: 0 }),
        },
      );
      if (!r.ok || !r.entry) throw new Error(kind);
      w = r.wallet;
      h = addLedger(h, [r.entry]);
    }
    const rebuilt = rebuildWallet([h], w.updated);
    expect(rebuilt.acorns).toBe(w.acorns);
    expect(rebuilt.games).toBe(w.games);
    expect(rebuilt.days).toEqual(w.days);
    expect(rebuilt.nest.owned).toEqual(w.nest.owned);
    expect(rebuilt.nest.colors).toEqual({ bow: 3 });
    expect(rebuilt.nest.worn.neck).toBe('bow');
    // And it reads back as a wallet file.
    expect(parseWallet(JSON.parse(JSON.stringify(rebuilt)))).toEqual(rebuilt);
  });

  it('reads a wallet strictly, but makes the nest in it valid', () => {
    const w = wallet({ acorns: 3 });
    expect(parseWallet(JSON.parse(JSON.stringify(w)))).toEqual(w);
    for (const bad of [
      { ...w, acorns: -1 },
      { ...w, games: 1.5 },
      { ...w, days: { x: { g: 1, c: [] } } },
      { ...w, version: 2 },
    ])
      expect(parseWallet(bad)).toBeNull();
    const odd = parseWallet({
      ...w,
      nest: { ...w.nest, owned: ['unicorn', 'bow'], worn: { head: 'unicorn' } },
    });
    expect(odd?.nest.owned).toContain('bow');
    expect(odd?.nest.owned).not.toContain('unicorn');
    expect(odd?.nest.worn.head).toBeNull();
  });
});
