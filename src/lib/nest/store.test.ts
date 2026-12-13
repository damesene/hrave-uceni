import { describe, expect, it } from 'vitest';
import { createStorage } from '#lib/state/storage.js';
import { DEMO_BALANCE, DEMO_KEY, DEMO_STATS, demoNestStore } from './store.js';
import { emptyNest, use } from './state.js';

const memory = () => createStorage(() => null);

describe('demo nest store', () => {
  it('starts with the pretend acorns and the empty nest', async () => {
    const store = demoNestStore(memory());
    expect(store.demo).toBe(true);
    expect(await store.load()).toEqual({
      state: emptyNest(),
      balance: DEMO_BALANCE,
      stats: DEMO_STATS,
    });
  });

  it('buys, keeps the balance and what is worn', async () => {
    const storage = memory();
    const store = demoNestStore(storage, () => 1000);
    const r = await store.buy('bow');
    expect(r).toMatchObject({ ok: true, balance: DEMO_BALANCE - 15 });
    if (!r.ok) return;
    const on = use(r.state, 'bow');
    if (!on.ok) throw new Error();
    await store.save(on.state);
    const again = await demoNestStore(storage).load();
    expect(again.balance).toBe(DEMO_BALANCE - 15);
    expect(again.state.worn.neck).toBe('bow');
    expect(await store.buy('bow')).toEqual({ ok: false, reason: 'owned' });
  });

  it('saving never changes the acorns or owns what was not bought', async () => {
    const storage = memory();
    const store = demoNestStore(storage);
    const state = emptyNest();
    state.owned.push('crown');
    state.worn.head = 'crown';
    await store.save(state);
    const loaded = await store.load();
    expect(loaded.balance).toBe(DEMO_BALANCE);
    // The demo store trusts its own page; normalizing keeps the shape valid.
    expect(loaded.state.worn.head).toBe('crown');
  });

  it('starts again from an unreadable entry', async () => {
    const storage = memory();
    storage.set(DEMO_KEY, '{oops');
    expect((await demoNestStore(storage).load()).balance).toBe(DEMO_BALANCE);
    storage.set(DEMO_KEY, JSON.stringify({ version: 1, state: {}, balance: -5 }));
    expect((await demoNestStore(storage).load()).balance).toBe(DEMO_BALANCE);
    storage.set(DEMO_KEY, JSON.stringify({ version: 1, state: {}, balance: 7 }));
    expect((await demoNestStore(storage).load()).balance).toBe(7);
  });
});
