/**
 * What the garden, the feeder and the wishes sell (accounts plan, F6b), as
 * purchase kinds: for each a pure `price(state, args)` (the acorns it costs,
 * or why it cannot be had) and a pure `apply(state, args, now)` (the state
 * after it; called only when `price` said yes). Each kind works on its own
 * state slice, so F6a's purchase registry can take each with one line (see
 * docs/plans/accounts.md, "F6b notes": the adapter maps the registry's state
 * to the slice and back). Until then `purchase()` runs a kind against a
 * `Wallet` (the demo wallet in store.ts). Relative imports only.
 */
import { unlocked, type NestStats } from '../nest/catalogue.js';
import { canFill, fill, getFeederFood, type FeederState } from '../nest/feeder.js';
import { fulfil, getWish, type WishState } from '../nest/wishes.js';
import { isFree, movePlant, plant, removePlant, type GardenState } from './garden.js';
import { getSeed, SEED_PRICE } from './seeds.js';

/** Why something cannot be had. */
export type Refusal =
  | 'unknown'
  /** Not unlocked yet by learning. */
  | 'locked'
  /** The plot is taken or not open. */
  | 'plot'
  /** The feeder still has food in it. */
  | 'full'
  /** No such wish open. */
  | 'no-wish'
  /** Nothing growing there. */
  | 'empty';

export type Priced = { ok: true; price: number } | { ok: false; reason: Refusal };

export interface PurchaseKind<S, A> {
  readonly kind: string;
  price(state: S, args: A): Priced;
  apply(state: S, args: A, now: number): S;
}

export interface SeedArgs {
  plot: number;
  seed: string;
  /** What unlocks the rarer seeds (known words and facts). */
  stats: NestStats;
}

export const seedPurchase: PurchaseKind<GardenState, SeedArgs> = {
  kind: 'seed',
  price(state, { plot, seed: id, stats }) {
    const seed = getSeed(id);
    if (!seed) return { ok: false, reason: 'unknown' };
    if (!unlocked(seed.unlock, stats)) return { ok: false, reason: 'locked' };
    if (!isFree(state, plot)) return { ok: false, reason: 'plot' };
    return { ok: true, price: SEED_PRICE[seed.kind] };
  },
  apply: (state, { plot: at, seed }) => plant(state, at, seed),
};

export interface FeederArgs {
  food: string;
  stats: NestStats;
}

export const feederPurchase: PurchaseKind<FeederState, FeederArgs> = {
  kind: 'feeder',
  price(state, { food: id, stats }) {
    const food = getFeederFood(id);
    if (!food) return { ok: false, reason: 'unknown' };
    if (!unlocked(food.unlock, stats)) return { ok: false, reason: 'locked' };
    if (!canFill(state)) return { ok: false, reason: 'full' };
    return { ok: true, price: food.price };
  },
  apply: (state, { food }) => fill(state, food),
};

export interface GiftArgs {
  /** The wish the gift is for (the open one). */
  wish: string;
}

export const giftPurchase: PurchaseKind<WishState, GiftArgs> = {
  kind: 'gift',
  price(state, { wish: id }) {
    const wish = getWish(id);
    if (!wish || state.open?.id !== id) return { ok: false, reason: 'no-wish' };
    return { ok: true, price: wish.gift.price };
  },
  apply: (state, _args, now) => fulfil(state, now),
};

export const removePlantPurchase: PurchaseKind<GardenState, { plot: number }> = {
  kind: 'remove-plant',
  price: (state, { plot }) =>
    state.plots[plot] ? { ok: true, price: 0 } : { ok: false, reason: 'empty' },
  apply: (state, { plot }) => removePlant(state, plot),
};

export const movePlantPurchase: PurchaseKind<GardenState, { from: number; to: number }> = {
  kind: 'move-plant',
  price(state, { from, to }) {
    if (!state.plots[from]) return { ok: false, reason: 'empty' };
    if (!Number.isInteger(to) || to < 0 || to >= state.plots.length || to === from)
      return { ok: false, reason: 'plot' };
    return { ok: true, price: 0 };
  },
  apply: (state, { from, to }) => movePlant(state, from, to),
};

/** Every kind, by its name (the names F6a's registry will use). */
export const PURCHASE_KINDS = {
  seed: seedPurchase,
  feeder: feederPurchase,
  gift: giftPurchase,
  'remove-plant': removePlantPurchase,
  'move-plant': movePlantPurchase,
} as const;

/** Where acorns come from and go to (the demo wallet until F6a's account wallet). */
export interface Wallet {
  readonly demo: boolean;
  balance(): Promise<number>;
  /** Takes `amount` acorns if there are enough; the balance after (or as it is). */
  spend(amount: number, note: string): Promise<{ ok: boolean; balance: number }>;
}

export type Purchased<S> =
  | { ok: true; state: S; balance: number; price: number }
  | { ok: false; reason: Refusal }
  | { ok: false; reason: 'short'; missing: number; balance: number };

/** One purchase: priced, paid (a free one touches no wallet), applied. */
export async function purchase<S, A>(
  kind: PurchaseKind<S, A>,
  state: S,
  args: A,
  wallet: Wallet,
  now: number,
): Promise<Purchased<S>> {
  const priced = kind.price(state, args);
  if (!priced.ok) return priced;
  if (priced.price === 0)
    return {
      ok: true,
      state: kind.apply(state, args, now),
      balance: await wallet.balance(),
      price: 0,
    };
  const paid = await wallet.spend(priced.price, kind.kind);
  if (!paid.ok)
    return {
      ok: false,
      reason: 'short',
      missing: priced.price - paid.balance,
      balance: paid.balance,
    };
  return {
    ok: true,
    state: kind.apply(state, args, now),
    balance: paid.balance,
    price: priced.price,
  };
}
