import { describe, expect, it } from 'vitest';
import { createStorage } from '#lib/state/storage.js';
import { DEMO_BALANCE, DEMO_KEY, demoNestStore } from '#lib/nest/store.js';
import { emptyFeeder, syncFeeder } from '#lib/nest/feeder.js';
import { emptyWishes, syncWishes, WISHES } from '#lib/nest/wishes.js';
import { emptyGarden, plant, syncGarden } from './garden.js';
import {
  feederPurchase,
  giftPurchase,
  movePlantPurchase,
  purchase,
  PURCHASE_KINDS,
  removePlantPurchase,
  seedPurchase,
  type Wallet,
} from './purchases.js';
import { demoWallet, gardenStore, feederStore } from './store.js';

const stats = { knownWords: 0, knownFacts: 0, games: 0 };
const learnt = { knownWords: 50, knownFacts: 50, games: 0 };
const garden = () => syncGarden(emptyGarden('2'), []).state;
const memory = () => createStorage(() => null);

function wallet(balance: number): Wallet & { spent: number[] } {
  const spent: number[] = [];
  return {
    demo: true,
    spent,
    async balance() {
      return balance;
    },
    async spend(amount) {
      if (amount > balance) return { ok: false, balance };
      spent.push(amount);
      balance -= amount;
      return { ok: true, balance };
    },
  };
}

describe('purchase kinds: price', () => {
  it('seed: the kind’s price, a free open plot, unlocked by learning', () => {
    const g = garden();
    expect(seedPurchase.price(g, { plot: 0, seed: 'daisy', stats })).toEqual({
      ok: true,
      price: 2,
    });
    expect(seedPurchase.price(g, { plot: 0, seed: 'rose', stats })).toEqual({ ok: true, price: 5 });
    expect(seedPurchase.price(g, { plot: 0, seed: 'apple', stats })).toEqual({
      ok: true,
      price: 10,
    });
    expect(seedPurchase.price(g, { plot: 0, seed: 'cherry', stats })).toEqual({
      ok: false,
      reason: 'locked',
    });
    expect(seedPurchase.price(g, { plot: 0, seed: 'cherry', stats: learnt }).ok).toBe(true);
    expect(seedPurchase.price(plant(g, 0, 'daisy'), { plot: 0, seed: 'daisy', stats })).toEqual({
      ok: false,
      reason: 'plot',
    });
    expect(seedPurchase.price(g, { plot: 6, seed: 'daisy', stats }).ok).toBe(false);
    expect(seedPurchase.price(g, { plot: 0, seed: 'x', stats }).ok).toBe(false);
  });

  it('feeder: 1 or 2 acorns, only into an empty feeder', () => {
    const f = emptyFeeder();
    expect(feederPurchase.price(f, { food: 'acorns', stats })).toEqual({ ok: true, price: 1 });
    expect(feederPurchase.price(f, { food: 'apple', stats })).toEqual({ ok: true, price: 2 });
    expect(feederPurchase.price(f, { food: 'honey', stats }).ok).toBe(false);
    const full = feederPurchase.apply(f, { food: 'apple', stats }, 0);
    expect(feederPurchase.price(full, { food: 'seeds', stats })).toEqual({
      ok: false,
      reason: 'full',
    });
  });

  it('gift: only for the open wish', () => {
    const open = syncWishes(
      emptyWishes(),
      [1, 2, 3, 4, 5].map((i) => ({ id: `g${i}` })),
      0,
    ).state;
    expect(giftPurchase.price(emptyWishes(), { wish: WISHES[0].id }).ok).toBe(false);
    expect(giftPurchase.price(open, { wish: WISHES[1].id }).ok).toBe(false);
    expect(giftPurchase.price(open, { wish: WISHES[0].id })).toEqual({
      ok: true,
      price: WISHES[0].gift.price,
    });
    expect(giftPurchase.apply(open, { wish: WISHES[0].id }, 0).fulfilled).toEqual([WISHES[0].id]);
  });

  it('removing and moving a plant are free', () => {
    const g = plant(garden(), 0, 'oak');
    expect(removePlantPurchase.price(g, { plot: 0 })).toEqual({ ok: true, price: 0 });
    expect(removePlantPurchase.price(g, { plot: 1 })).toEqual({ ok: false, reason: 'empty' });
    expect(movePlantPurchase.price(g, { from: 0, to: 3 })).toEqual({ ok: true, price: 0 });
    expect(movePlantPurchase.price(g, { from: 0, to: 9 }).ok).toBe(false);
    expect(Object.keys(PURCHASE_KINDS)).toEqual([
      'seed',
      'feeder',
      'gift',
      'remove-plant',
      'move-plant',
    ]);
    for (const [name, kind] of Object.entries(PURCHASE_KINDS)) expect(kind.kind).toBe(name);
  });
});

describe('purchase()', () => {
  it('pays and applies; too few acorns changes nothing', async () => {
    const w = wallet(3);
    const r = await purchase(seedPurchase, garden(), { plot: 2, seed: 'daisy', stats }, w, 0);
    expect(r).toMatchObject({ ok: true, balance: 1, price: 2 });
    if (r.ok) expect(r.state.plots[2]?.seed).toBe('daisy');
    const short = await purchase(seedPurchase, garden(), { plot: 2, seed: 'oak', stats }, w, 0);
    expect(short).toEqual({ ok: false, reason: 'short', missing: 9, balance: 1 });
    expect(w.spent).toEqual([2]);
  });

  it('a free kind touches no wallet', async () => {
    const w = wallet(0);
    const r = await purchase(removePlantPurchase, plant(garden(), 0, 'oak'), { plot: 0 }, w, 0);
    expect(r).toMatchObject({ ok: true, balance: 0, price: 0 });
    expect(w.spent).toEqual([]);
  });
});

describe('demo port', () => {
  it('the demo wallet spends the nest demo’s pretend acorns (one purse)', async () => {
    const storage = memory();
    const w = demoWallet(storage);
    expect(await w.balance()).toBe(DEMO_BALANCE);
    expect(await w.spend(10, 'seed')).toEqual({ ok: true, balance: DEMO_BALANCE - 10 });
    expect((await demoNestStore(storage).load()).balance).toBe(DEMO_BALANCE - 10);
    // The nest's purchases are seen by the wallet too, and its owned items are kept.
    await demoNestStore(storage).buy('bow');
    expect(await w.balance()).toBe(DEMO_BALANCE - 25);
    await w.spend(1, 'feeder');
    expect((await demoNestStore(storage).load()).state.owned).toContain('bow');
    expect(await w.spend(1000, 'seed')).toEqual({ ok: false, balance: DEMO_BALANCE - 26 });
    storage.set(DEMO_KEY, 'broken');
    expect(await w.balance()).toBe(DEMO_BALANCE);
  });

  it('slices keep their state apart, per grade for the garden', () => {
    const storage = memory();
    const g2 = gardenStore('2', storage);
    g2.save(plant(garden(), 0, 'oak'));
    expect(g2.load().plots[0]?.seed).toBe('oak');
    expect(gardenStore('1', storage).load().plots[0]).toBeNull();
    const f = feederStore(storage);
    const fed = syncFeeder(emptyFeeder(), [], 0).state;
    f.save(fed);
    expect(f.load()).toEqual(fed);
    storage.set('hrave-uceni:feeder', '{');
    expect(f.load()).toEqual(emptyFeeder());
  });
});
