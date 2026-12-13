/**
 * "Od minule 3× zasvítilo sluníčko", "Přiběhla veverka!" (accounts plan, F6b): what
 * changed in the garden, the feeder and the wishes since this device last
 * showed them. The state itself lives in the wallet (synced); this keeps
 * only a few counts of what was last shown (`hrave-uceni:yard-seen`), for
 * these lines and nothing else. Nothing is news before the wallet came from
 * the API on this device, and the first time a page is shown here nothing
 * is: it only notes what it showed (no burst of old sunshine on a new device).
 */
import { fruitWaiting, type GardenState } from '#lib/garden/garden.js';
import type { FeederState, VisitorId } from '#lib/nest/feeder.js';
import { completedSets, type ItemSet } from '#lib/nest/sets.js';
import { getWish, type Wish, type WishState } from '#lib/nest/wishes.js';
import { account } from './account.svelte.js';
import { appStorage } from './storage.js';

export const YARD_SEEN_KEY = 'hrave-uceni:yard-seen';

interface GardenSeen {
  games: number;
  weeds: number;
  fruit: number;
}

interface YardSeen {
  /** Whose it is: another child logging in here starts afresh. */
  login?: string;
  gardens: Record<string, GardenSeen>;
  /** The feeder's visitors so far, the last visit (`id@day`), wishes made, sets complete. */
  nest?: { visited: number; visit: string; made: number; sets: number };
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

function read(): YardSeen {
  const login = account.profile?.login;
  try {
    const raw = JSON.parse(appStorage.get(YARD_SEEN_KEY) ?? 'null') as unknown;
    if (isRecord(raw) && isRecord(raw.gardens) && raw.login === login)
      return raw as unknown as YardSeen;
  } catch {
    // Unreadable: as on a new device.
  }
  return { login, gardens: {} };
}

const write = (seen: YardSeen) => appStorage.set(YARD_SEEN_KEY, JSON.stringify(seen));

export interface GardenNews {
  sunshine: number;
  newWeeds: boolean;
  newFruit: boolean;
}

/** The key of the account's one garden in `gardens` (it was one per grade before "Garden v2"). */
const GARDEN_SEEN = 'garden';

/** What the garden got since it was last shown here; notes it as shown. */
export function gardenNews(garden: GardenState): GardenNews | null {
  if (!account.walletLoaded) return null;
  const seen = read();
  const before = seen.gardens[GARDEN_SEEN];
  const now: GardenSeen = { games: garden.games, weeds: garden.weeds, fruit: fruitWaiting(garden) };
  write({ ...seen, gardens: { ...seen.gardens, [GARDEN_SEEN]: now } });
  if (!before) return null;
  return {
    sunshine: Math.max(0, now.games - before.games),
    newWeeds: now.weeds > before.weeds,
    newFruit: now.fruit > before.fruit,
  };
}

export interface NestNews {
  arrived: VisitorId | null;
  firstVisit: boolean;
  opened: Wish | null;
  completed: ItemSet[];
}

/** What the feeder, the wishes and the sets got since they were last shown here; notes them. */
export function nestNews(
  feeder: FeederState,
  wishes: WishState,
  owned: readonly string[],
): NestNews | null {
  if (!account.walletLoaded) return null;
  const seen = read();
  const sets = completedSets(owned);
  const visit = feeder.visitor ? `${feeder.visitor.id}@${feeder.visitor.day}` : '';
  const now = { visited: feeder.visited.length, visit, made: wishes.made, sets: sets.length };
  write({ ...seen, nest: now });
  const before = seen.nest;
  if (!before) return null;
  return {
    arrived: visit && visit !== before.visit ? feeder.visitor!.id : null,
    firstVisit: now.visited > before.visited,
    opened: now.made > before.made && wishes.open ? (getWish(wishes.open.id) ?? null) : null,
    completed: now.sets > before.sets ? sets.slice(before.sets) : [],
  };
}
