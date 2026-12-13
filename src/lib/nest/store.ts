/**
 * What the nest page talks to: load the nest, buy one item, save what is worn
 * and placed. The page knows nothing else, so swapping the demo store for the
 * account's (F6: the acorns and nest from the progress loaded at the app
 * start, `POST /api/shop/buy`, outfit changes with the next results batch) is
 * one line in `nestStore()`.
 */
import type { NestStats } from './catalogue.js';
import { buy, emptyNest, normalizeNest, type Bought, type NestState } from './state.js';
import { appStorage, KEY_PREFIX, type KeyValueStorage } from '#lib/state/storage.js';

export interface NestSnapshot {
  state: NestState;
  /** Acorns to spend. */
  balance: number;
  stats: NestStats;
}

export interface NestStore {
  /** A demo store plays with pretend acorns (the page says so). */
  readonly demo: boolean;
  load(): Promise<NestSnapshot>;
  /** One purchase (food is eaten at once). */
  buy(itemId: string): Promise<Bought>;
  /** What is worn and placed (free, no acorns change). */
  save(state: NestState): Promise<void>;
}

/** DEMO: the pretend acorns a demo nest starts with. */
export const DEMO_BALANCE = 100;
/** DEMO: progress that leaves some items locked and some unlocked. */
export const DEMO_STATS: NestStats = { knownWords: 12, knownFacts: 25, games: 8 };
/** DEMO: where the demo nest lives (this device only, never sent). */
export const DEMO_KEY = `${KEY_PREFIX}nest-demo`;

interface DemoStored {
  version: 1;
  state: unknown;
  balance: number;
}

/**
 * DEMO store: the shop as a standalone game with pretend acorns, kept in
 * `appStorage` (or the storage given, in tests). No request ever.
 */
export function demoNestStore(
  storage: KeyValueStorage = appStorage,
  now: () => number = Date.now,
): NestStore {
  function read(): { state: NestState; balance: number } {
    try {
      const raw = JSON.parse(storage.get(DEMO_KEY) ?? 'null') as DemoStored | null;
      if (raw && raw.version === 1 && Number.isInteger(raw.balance) && raw.balance >= 0)
        return { state: normalizeNest(raw.state), balance: raw.balance };
    } catch {
      // Unreadable: start again.
    }
    return { state: emptyNest(), balance: DEMO_BALANCE };
  }
  function write(state: NestState, balance: number) {
    storage.set(DEMO_KEY, JSON.stringify({ version: 1, state, balance } satisfies DemoStored));
  }

  return {
    demo: true,
    async load() {
      return { ...read(), stats: DEMO_STATS };
    },
    async buy(itemId) {
      const { state, balance } = read();
      const result = buy(state, itemId, balance, DEMO_STATS, now());
      if (result.ok) write(result.state, result.balance);
      return result;
    },
    async save(state) {
      write(normalizeNest(state), read().balance);
    },
  };
}

/** The store of the nest page. F6: the account's store when logged in. */
export function nestStore(): NestStore {
  return demoNestStore();
}
