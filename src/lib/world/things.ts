/**
 * The things that stand in the owl's world (owner, 2026-12-14): the feeding
 * places and the beehive. The bird feeder on the tree's branch stands from
 * the start, free, so the first animals come at once; every other thing is
 * opened for acorns ("Postavit", the purchase `build`, `kinds/build.ts`),
 * its price and unlock in `THING_TERMS` (`src/lib/economy/numbers.ts`).
 *
 * - A feeding place not built yet brings no animal and takes no food (the
 *   `basket-feeder` change refuses it, `visit`
 *   skips it).
 * - The beehive stands by Louka and is built once Louka is open (`needs`).
 *   Built, its bees pollinate Louka (its plants bear every
 *   `GARDEN.pollinatedFruitEvery` games instead of every `fruitEvery`) and
 *   its bees make a honey every `GARDEN.honeyEvery` games (`tickYard`),
 *   stored in the hive up to `GARDEN.hiveHoney` (owner, 2026-12-14) until
 *   the child collects it into the basket (the free change `collect-honey`).
 *
 * The state is one wallet part (`things`, `src/lib/economy/yard.ts`), parsed
 * strictly, so `user:rebuild` makes it again from the ledger. Pure, relative
 * imports only (the API runs it).
 */
import { GARDEN, THING_TERMS, type Unlock } from '../economy/numbers.js';
import type { AreaId, ProduceId } from '../garden/seeds.js';
import type { FeedingPlaceId } from '../nest/animals.js';

export const THING_IDS = ['nut-bowl', 'bowl', 'krmelec', 'beehive'] as const;
export type ThingId = (typeof THING_IDS)[number];

export interface Thing {
  id: ThingId;
  /** "Krmelec". */
  name: string;
  /** "krmelec" ("Postavit krmelec za 15 žaludů?"). */
  accusative: string;
  /** From `THING_TERMS`. */
  price: number;
  unlock: Unlock;
  /** The feeding place it is (its animals come once it is built). */
  feeding?: FeedingPlaceId;
  /** An area that must be open first (the beehive: Louka). */
  needs?: AreaId;
}

type RawThing = Omit<Thing, 'price' | 'unlock'>;

const RAW: readonly RawThing[] = [
  {
    id: 'nut-bowl',
    name: 'Miska pro veverku',
    accusative: 'misku pro veverku',
    feeding: 'nut-bowl',
  },
  { id: 'bowl', name: 'Miska u plotu', accusative: 'misku u plotu', feeding: 'bowl' },
  { id: 'krmelec', name: 'Krmelec', accusative: 'krmelec', feeding: 'krmelec' },
  { id: 'beehive', name: 'Úl', accusative: 'úl', needs: 'meadow' },
];

export const THINGS: Readonly<Record<ThingId, Thing>> = Object.fromEntries(
  RAW.map((t) => [t.id, { ...t, ...THING_TERMS[t.id]! }]),
) as Record<ThingId, Thing>;

export const isThingId = (v: unknown): v is ThingId =>
  typeof v === 'string' && (THING_IDS as readonly string[]).includes(v);

/** The feeding places that stand from the start, free (owner: the bird feeder). */
export const FREE_FEEDING: readonly FeedingPlaceId[] = ['bird-feeder'];

/** The beehive's area: its bees pollinate it. */
export const HIVE_AREA: AreaId = 'meadow';
/** What the beehive gives (collected into the basket). */
export const HIVE_PRODUCE: ProduceId = 'honey';

export interface ThingsState {
  version: 1;
  /** The things built, in `THING_IDS` order. */
  built: ThingId[];
  /** Honey waiting in the beehive (0 to `GARDEN.hiveHoney`). */
  honey: number;
}

export function emptyThings(): ThingsState {
  return { version: 1, built: [], honey: 0 };
}

export const isBuilt = (state: ThingsState, id: ThingId): boolean => state.built.includes(id);

/** A thing built (nothing changes when it stands). */
export function build(state: ThingsState, id: ThingId): ThingsState {
  if (isBuilt(state, id)) return state;
  return {
    ...state,
    built: THING_IDS.filter((t) => t === id || state.built.includes(t)),
  };
}

/** One honey more in a hive that stands, up to its cap. */
export function makeHoney(state: ThingsState): ThingsState {
  if (!hiveBuilt(state) || state.honey >= GARDEN.hiveHoney) return state;
  return { ...state, honey: state.honey + 1 };
}

/** The hive with `n` honey taken out. */
export function takeHoney(state: ThingsState, n: number): ThingsState {
  const taken = Math.min(Math.max(0, n), state.honey);
  return taken ? { ...state, honey: state.honey - taken } : state;
}

/** Whether a feeding place stands: free from the start, or built. */
export function feedingOpen(state: ThingsState, place: FeedingPlaceId): boolean {
  if (FREE_FEEDING.includes(place)) return true;
  return THING_IDS.some((id) => THINGS[id].feeding === place && isBuilt(state, id));
}

/** Whether the beehive stands (its bees pollinate `HIVE_AREA`, it gives honey). */
export const hiveBuilt = (state: ThingsState): boolean => isBuilt(state, 'beehive');

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** A stored state parsed strictly (unknown ids dropped, each once, in order); never throws. */
export function normalizeThings(raw: unknown): ThingsState {
  if (!isRecord(raw) || raw.version !== 1 || !Array.isArray(raw.built)) return emptyThings();
  const built = raw.built as unknown[];
  const honey =
    typeof raw.honey === 'number' && Number.isInteger(raw.honey) && raw.honey > 0
      ? Math.min(raw.honey, GARDEN.hiveHoney)
      : 0;
  return { version: 1, built: THING_IDS.filter((id) => built.includes(id)), honey };
}
