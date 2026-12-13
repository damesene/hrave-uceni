/**
 * Where the garden, the feeder, the wishes and the sets are kept until F6a
 * wires them to the account (accounts plan, F6b): each slice on its own key
 * in `appStorage` (this device only, never sent), and the demo wallet, which
 * spends the nest demo's pretend acorns (one pretend purse for the nest, the
 * garden and the feeder). No request ever. The integration swaps these for
 * the account's: the slices into nest.json (feeder, wishes, sets: user
 * level) and progress.json (the garden, per grade), the wallet for F6a's.
 */
import { normalizeGarden, type GardenState } from './garden.js';
import type { Wallet } from './purchases.js';
import { normalizeFeeder, type FeederState } from '#lib/nest/feeder.js';
import { normalizeSets, type SetsState } from '#lib/nest/sets.js';
import { emptyNest } from '#lib/nest/state.js';
import { DEMO_BALANCE, DEMO_KEY } from '#lib/nest/store.js';
import { normalizeWishes, type WishState } from '#lib/nest/wishes.js';
import { appStorage, KEY_PREFIX, type KeyValueStorage } from '#lib/state/storage.js';

export interface SliceStore<T> {
  load(): T;
  save(value: T): void;
}

function slice<T>(
  key: string,
  normalize: (raw: unknown) => T,
  storage: KeyValueStorage,
): SliceStore<T> {
  return {
    load() {
      try {
        return normalize(JSON.parse(storage.get(key) ?? 'null'));
      } catch {
        return normalize(null);
      }
    },
    save(value) {
      storage.set(key, JSON.stringify(value));
    },
  };
}

export const gardenKey = (grade: string) => `${KEY_PREFIX}grade-${grade}:garden`;
export const FEEDER_KEY = `${KEY_PREFIX}feeder`;
export const WISHES_KEY = `${KEY_PREFIX}wishes`;
export const SETS_KEY = `${KEY_PREFIX}sets`;

export const gardenStore = (
  grade: string,
  storage: KeyValueStorage = appStorage,
): SliceStore<GardenState> =>
  slice(gardenKey(grade), (raw) => normalizeGarden(raw, grade), storage);
export const feederStore = (storage: KeyValueStorage = appStorage): SliceStore<FeederState> =>
  slice(FEEDER_KEY, normalizeFeeder, storage);
export const wishesStore = (storage: KeyValueStorage = appStorage): SliceStore<WishState> =>
  slice(WISHES_KEY, normalizeWishes, storage);
export const setsStore = (storage: KeyValueStorage = appStorage): SliceStore<SetsState> =>
  slice(SETS_KEY, normalizeSets, storage);

/**
 * DEMO wallet: the nest demo's pretend acorns (`hrave-uceni:nest-demo`,
 * `DEMO_BALANCE` before the first purchase), spent here too, so the nest and
 * the garden share one pretend purse. F6a replaces it with the account's.
 */
export function demoWallet(storage: KeyValueStorage = appStorage): Wallet {
  function read(): { state: unknown; balance: number } {
    try {
      const raw = JSON.parse(storage.get(DEMO_KEY) ?? 'null') as {
        version?: unknown;
        state?: unknown;
        balance?: unknown;
      } | null;
      if (raw?.version === 1 && Number.isInteger(raw.balance) && (raw.balance as number) >= 0)
        return { state: raw.state, balance: raw.balance as number };
    } catch {
      // Unreadable: as the nest's demo store, start again.
    }
    return { state: emptyNest(), balance: DEMO_BALANCE };
  }
  return {
    demo: true,
    async balance() {
      return read().balance;
    },
    async spend(amount) {
      const { state, balance } = read();
      if (!Number.isInteger(amount) || amount < 0 || amount > balance)
        return { ok: false, balance };
      storage.set(DEMO_KEY, JSON.stringify({ version: 1, state, balance: balance - amount }));
      return { ok: true, balance: balance - amount };
    },
  };
}

/** The wallet of the garden and the feeder. F6a: the account's when logged in. */
export function gardenWallet(): Wallet {
  return demoWallet();
}
