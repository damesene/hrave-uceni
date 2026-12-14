/**
 * "Od minule 3× zasvítilo sluníčko", "Přiběhla veverka!" (accounts plan, F6b): what
 * changed in the garden, the animals and the wishes since this device last
 * showed them. The state itself lives in the wallet (synced); this keeps
 * only a few counts of what was last shown (`hrave-uceni:yard-seen`), for
 * these lines and nothing else. Nothing is news before the wallet came from
 * the API on this device, and the first time a page is shown here nothing
 * is: it only notes what it showed (no burst of old sunshine on a new device).
 */
import { fruitWaiting, type GardenState } from '#lib/garden/garden.js';
import { friendsOf, type AnimalId, type AnimalsState } from '#lib/nest/animals.js';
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
  /** Visits so far (all animals), friends, wishes made, sets complete. */
  nest?: { visits: number; friends: number; made: number; sets: number };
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
  const now: GardenSeen = {
    games: garden.games,
    weeds: garden.weeds.length,
    fruit: fruitWaiting(garden),
  };
  write({ ...seen, gardens: { ...seen.gardens, [GARDEN_SEEN]: now } });
  if (!before) return null;
  return {
    sunshine: Math.max(0, now.games - before.games),
    newWeeds: now.weeds > before.weeds,
    newFruit: now.fruit > before.fruit,
  };
}

export interface NestNews {
  /** The animals that came since (today's, newest last). */
  arrived: AnimalId[];
  /** Animals that became friends since. */
  tamed: AnimalId[];
  opened: Wish | null;
  completed: ItemSet[];
}

const visitCount = (animals: AnimalsState) =>
  Object.values(animals.visits).reduce((n, v) => n + (v ?? 0), 0);

/** What the animals, the wishes and the sets got since they were last shown here; notes them. */
export function nestNews(
  animals: AnimalsState,
  wishes: WishState,
  owned: readonly string[],
): NestNews | null {
  if (!account.walletLoaded) return null;
  const seen = read();
  const sets = completedSets(owned);
  const friends = friendsOf(animals);
  const now = {
    visits: visitCount(animals),
    friends: friends.length,
    made: wishes.made,
    sets: sets.length,
  };
  write({ ...seen, nest: now });
  const before = seen.nest;
  if (!before) return null;
  const came = Math.max(0, now.visits - before.visits);
  return {
    arrived: came ? (animals.today?.ids ?? []).slice(-came) : [],
    tamed: now.friends > before.friends ? friends.slice(before.friends) : [],
    opened: now.made > before.made && wishes.open ? (getWish(wishes.open.id) ?? null) : null,
    completed: now.sets > before.sets ? sets.slice(before.sets) : [],
  };
}
