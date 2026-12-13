import { describe, expect, it } from 'vitest';
import { emptyNest } from '../nest/state.js';
import { RECOLOR_PRICE, SPELL_PRICE } from './numbers.js';
import {
  parsePurchase,
  purchase,
  replayPurchase,
  type PurchaseContext,
  type PurchaseKind,
  type PurchaseRequest,
} from './purchase.js';
import { PURCHASES } from './purchases.js';
import { NOW, wallet } from './test-helpers.js';
import { walletPart, withPart, type WalletPart } from './wallet.js';

const STATS = { knownWords: 0, knownFacts: 0, games: 0, stickers: 0 };
const ctx = (over: Partial<PurchaseContext> = {}): PurchaseContext => ({
  now: NOW,
  day: '2026-12-13',
  stats: () => STATS,
  ...over,
});
let n = 0;
const req = (kind: string, args: Record<string, unknown>): PurchaseRequest => ({
  id: `buy-${String(++n).padStart(6, '0')}`,
  kind,
  tz: 60,
  args,
});
const buy = (
  w: ReturnType<typeof wallet>,
  kind: string,
  args: Record<string, unknown>,
  c = ctx(),
) => purchase(PURCHASES, w, req(kind, args), c);

describe('the purchase pipeline (F6)', () => {
  it('registers item, food, recolor and spell', () => {
    expect(Object.keys(PURCHASES).sort()).toEqual(['food', 'item', 'recolor', 'spell']);
    for (const [name, kind] of Object.entries(PURCHASES)) expect(kind.kind).toBe(name);
  });

  it('reads a request: id, kind, tz and the kind’s own arguments', () => {
    expect(parsePurchase({ id: 'buy-000001', kind: 'item', tz: 60, item: 'bow' })).toEqual({
      id: 'buy-000001',
      kind: 'item',
      tz: 60,
      args: { item: 'bow' },
    });
    for (const bad of [
      null,
      [],
      { kind: 'item', tz: 0, item: 'bow' },
      { id: 'x', kind: 'item', tz: 0 },
      { id: 'buy-000001', kind: 'item', tz: 2000 },
      { id: 'buy-000001', kind: 3, tz: 0 },
    ])
      expect(parsePurchase(bad)).toBeNull();
  });

  it('buys an item: the price taken, owned, put on, a ledger line; a second time is paid once', () => {
    const request = req('item', { item: 'bow' });
    const r = purchase(PURCHASES, wallet({ acorns: 7 }), request, ctx());
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.wallet.acorns).toBe(2);
    expect(r.wallet.nest.owned).toContain('bow');
    expect(r.wallet.nest.worn.neck).toBe('bow');
    expect(r.entry).toMatchObject({
      n: -5,
      why: 'shop',
      p: request.id,
      kind: 'item',
      args: { item: 'bow' },
    });
    const again = purchase(PURCHASES, r.wallet, request, ctx());
    expect(again).toMatchObject({ ok: true, entry: r.entry });
    if (again.ok) expect(again.wallet).toBe(r.wallet);
  });

  it('refuses an item owned, locked, out of order, short or unknown, and changes nothing', () => {
    const w = wallet({ acorns: 100 });
    const owned = buy(w, 'item', { item: 'bow' });
    if (!owned.ok) throw new Error('bow');
    expect(buy(owned.wallet, 'item', { item: 'bow' })).toEqual({ ok: false, reason: 'owned' });
    expect(buy(w, 'item', { item: 'wizard-hat' })).toEqual({ ok: false, reason: 'locked' });
    expect(
      buy(w, 'item', { item: 'wizard-hat' }, ctx({ stats: () => ({ ...STATS, knownWords: 30 }) }))
        .ok,
    ).toBe(true);
    expect(
      buy(w, 'item', { item: 'home-hollow' }, ctx({ stats: () => ({ ...STATS, stickers: 99 }) })),
    ).toEqual({
      ok: false,
      reason: 'needs',
      item: 'home-cosy',
    });
    expect(buy(wallet({ acorns: 3 }), 'item', { item: 'bow' })).toEqual({
      ok: false,
      reason: 'short',
      missing: 2,
    });
    for (const [kind, args] of [
      ['item', { item: 'unicorn' }],
      ['item', { item: 'food-apple' }],
      ['item', { item: 'bow', extra: 1 }],
      ['teleport', {}],
      ['__proto__', {}],
    ] as const)
      expect(buy(w, kind, args)).toEqual({ ok: false, reason: 'unknown' });
  });

  it('feeds: food is eaten, never owned, always for sale', () => {
    const r = buy(wallet({ acorns: 2 }), 'food', { item: 'food-pie' });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.wallet.acorns).toBe(0);
    expect(r.wallet.nest.meals).toMatchObject({ lastFedAt: NOW, lastMeal: 'feast' });
    expect(r.wallet.nest.owned).not.toContain('food-pie');
    expect(buy(r.wallet, 'food', { item: 'food-pie' })).toMatchObject({ reason: 'short' });
    expect(buy(r.wallet, 'food', { item: 'bow' })).toEqual({ ok: false, reason: 'unknown' });
  });

  it(`recolours an owned thing for ${RECOLOR_PRICE}, back and forth, never the same colour twice in a row`, () => {
    const start = buy(wallet({ acorns: 20 }), 'item', { item: 'ladybird' });
    if (!start.ok) throw new Error('ladybird');
    const red = buy(start.wallet, 'recolor', { item: 'ladybird', hue: 2 });
    if (!red.ok) throw new Error('recolor');
    expect(red.wallet.acorns).toBe(start.wallet.acorns - RECOLOR_PRICE);
    expect(red.wallet.nest.colors).toEqual({ ladybird: 2 });
    expect(buy(red.wallet, 'recolor', { item: 'ladybird', hue: 2 })).toEqual({
      ok: false,
      reason: 'same',
    });
    const back = buy(red.wallet, 'recolor', { item: 'ladybird', hue: 0 });
    expect(back.ok && back.wallet.nest.colors).toEqual({});
    expect(buy(start.wallet, 'recolor', { item: 'snail', hue: 1 })).toEqual({
      ok: false,
      reason: 'not-owned',
    });
    // Not recolourable (a bubble, a sky), or no such colour: not a request.
    for (const args of [
      { item: 'bubble-ahoj', hue: 1 },
      { item: 'sky-stars', hue: 1 },
      { item: 'ladybird', hue: 6 },
    ])
      expect(buy(start.wallet, 'recolor', args)).toEqual({ ok: false, reason: 'unknown' });
  });

  it(`casts a spell for ${SPELL_PRICE} until the child's midnight; yesterday's are dropped`, () => {
    const w = wallet({ acorns: 10, nest: { ...emptyNest(), spells: { confetti: '2026-12-12' } } });
    const r = buy(w, 'spell', { spell: 'bubbles' });
    if (!r.ok) throw new Error('spell');
    expect(r.wallet.acorns).toBe(10 - SPELL_PRICE);
    expect(r.wallet.nest.spells).toEqual({ bubbles: '2026-12-13' });
    expect(buy(r.wallet, 'spell', { spell: 'bubbles' })).toEqual({ ok: false, reason: 'active' });
    // Tomorrow it can be cast again.
    expect(buy(r.wallet, 'spell', { spell: 'bubbles' }, ctx({ day: '2026-12-14' })).ok).toBe(true);
    expect(buy(w, 'spell', { spell: 'thunder' })).toEqual({ ok: false, reason: 'unknown' });
  });

  it('runs a stored purchase again for a rebuild, without its checks', () => {
    const r = buy(
      wallet({ acorns: 60 }),
      'item',
      { item: 'crown' },
      ctx({ stats: () => ({ ...STATS, stickers: 40 }) }),
    );
    if (!r.ok || !r.entry) throw new Error('crown');
    const again = replayPurchase(PURCHASES, wallet({ acorns: 60 }), r.entry, ctx());
    expect(again.acorns).toBe(5);
    expect(again.nest.worn.head).toBe('crown');
    expect(again.applied).toEqual([r.entry.p]);
  });

  it('takes a new kind with one entry in a registry (how F6b adds seeds)', () => {
    // A part of the wallet the new module owns, and a kind that writes it.
    const garden: WalletPart<{ seeds: string[] }> = {
      key: 'garden',
      empty: () => ({ seeds: [] }),
      normalize: (raw) => ({
        seeds: Array.isArray((raw as { seeds?: unknown }).seeds)
          ? ((raw as { seeds: unknown[] }).seeds.filter((s) => typeof s === 'string') as string[])
          : [],
      }),
    };
    const seed: PurchaseKind<{ seed: 'flower' | 'tree' }> = {
      kind: 'seed',
      parse: ({ seed, ...rest }) =>
        (seed === 'flower' || seed === 'tree') && !Object.keys(rest).length ? { seed } : null,
      price: (_w, { seed }) => ({ ok: true, price: seed === 'flower' ? 2 : 10 }),
      apply: (w, { seed }) =>
        withPart(w, garden, { seeds: [...walletPart(w, garden).seeds, seed] }),
    };
    const kinds = { ...PURCHASES, [seed.kind]: seed as PurchaseKind<unknown> };
    const r = purchase(kinds, wallet({ acorns: 5 }), req('seed', { seed: 'flower' }), ctx());
    expect(r.ok && r.wallet.acorns).toBe(3);
    expect(r.ok && walletPart(r.wallet, garden)).toEqual({ seeds: ['flower'] });
    expect(purchase(kinds, wallet({ acorns: 5 }), req('seed', { seed: 'tree' }), ctx())).toEqual({
      ok: false,
      reason: 'short',
      missing: 5,
    });
  });
});
