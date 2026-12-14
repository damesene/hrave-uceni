/**
 * The garden, the feeder and the wishes in the wallet (F6b): three parts of
 * nest.json (`walletPart`), so they sync across devices and `user:rebuild`
 * makes them again from the ledger like the acorns.
 *
 * - `garden`: the account's garden (`GardenState`: an area per grade, the
 *   can, the weeds, the basket; "Garden v2");
 * - `animals` (the feeding places, the visits, who is here today; friends
 *   are the animals tamed) and `wishes`: one per child (user level);
 * - `things`: what stands in the world besides the bird feeder (the other
 *   feeding places, the beehive), built for acorns (`kinds/build.ts`).
 *
 * Everything that happens "with a game" (sunshine, weeds, fruit, the
 * animals' visits, a new wish, the water of a watering round, a weed pulled) follows the game
 * lines of the ledger (`tickYard`), never the clock: the API, the browser
 * and the rebuild read the same lines and get the same state. Pure,
 * relative imports only.
 */
import {
  emptyGarden,
  normalizeGarden,
  openFirstArea,
  parseCellKey,
  pullWeed,
  sunshine,
  water,
  type GardenState,
} from '../garden/garden.js';
import {
  emptyAnimals,
  friendsOf,
  normalizeAnimals,
  visit,
  type AnimalsState,
} from '../nest/animals.js';
import { countGame, emptyWishes, normalizeWishes, type WishState } from '../nest/wishes.js';
import type { LedgerEntry } from '../progress/files.js';
import {
  emptyThings,
  feedingOpen,
  HIVE_AREA,
  hiveBuilt,
  makeHoney,
  normalizeThings,
  type ThingsState,
} from '../world/things.js';
import { GARDEN as NUMBERS } from './numbers.js';
import { walletPart, withPart, type WalletFile, type WalletPart } from './wallet.js';

/** The account's garden (version 2). */
export const GARDEN: WalletPart<GardenState> = {
  key: 'garden',
  empty: emptyGarden,
  normalize: normalizeGarden,
};

export const ANIMALS_PART: WalletPart<AnimalsState> = {
  key: 'animals',
  empty: emptyAnimals,
  normalize: normalizeAnimals,
};

export const WISHES: WalletPart<WishState> = {
  key: 'wishes',
  empty: emptyWishes,
  normalize: normalizeWishes,
};

/** The things built in the world (feeding places, the beehive; `src/lib/world/things.ts`). */
export const THINGS_PART: WalletPart<ThingsState> = {
  key: 'things',
  empty: emptyThings,
  normalize: normalizeThings,
};

type Parts = Pick<WalletFile, 'parts'>;

export const gardenOf = (wallet: Parts): GardenState => walletPart(wallet, GARDEN);

export const withGarden = (wallet: WalletFile, garden: GardenState): WalletFile =>
  withPart(wallet, GARDEN, garden);

export const animalsOf = (wallet: Parts): AnimalsState => walletPart(wallet, ANIMALS_PART);
export const wishesOf = (wallet: Parts): WishState => walletPart(wallet, WISHES);
export const thingsOf = (wallet: Parts): ThingsState => walletPart(wallet, THINGS_PART);

/** The garden's own rounds (`LedgerEntry.gd`): a watering, or one weed's question. */
export type GardenRound = 'water' | 'weed';

/** The weed in the ledger line's cell (`w`, `flowerbed-0-1`) pulled; others stay. */
function pullAt(garden: GardenState, w: string | undefined): GardenState {
  const cell = w === undefined ? null : parseCellKey(w);
  return cell ? pullWeed(garden, cell) : garden;
}

/**
 * The wallet after the game lines of a batch (`why: 'game'`, in order), each
 * one game finished:
 * - the garden: the first game, of any grade (`gr`), opens the first area
 *   (Záhonek) free when none is open yet; a watering round adds a drop per right
 *   answer (`r`; a wrong one adds none), a weed's round all right (`r` =
 *   `a`) pulls its weed (`w`), any other game is sunshine on every area (a drop's
 *   growth, every 4th a weed, every 5th produce; with the beehive built
 *   Louka's every 3rd, and a honey in the hive every 4th, kept there up to
 *   `hiveHoney` until collected: owner, 2026-12-14);
 * - the animals: food at a feeding place that stands (`things`) brings its animal, the garden one
 *   garden animal, on the game's local day (`d`);
 * - the wishes: counted, a new wish from a friend when due.
 * Garden rounds count for the feeder and the wishes like any game (a mixed
 * watering round once: its parts, `pt`, only water). Other lines are left out.
 */
export function tickYard(wallet: WalletFile, lines: readonly LedgerEntry[]): WalletFile {
  const games = lines.filter((e) => e.why === 'game');
  if (!games.length) return wallet;
  let garden = gardenOf(wallet);
  let animals = animalsOf(wallet);
  let wishes = wishesOf(wallet);
  const built = thingsOf(wallet);
  let things = built;
  const hive = hiveBuilt(built) ? { area: HIVE_AREA } : null;
  const open = (place: Parameters<typeof feedingOpen>[1]) => feedingOpen(things, place);
  for (const e of games) {
    const day = e.d ?? e.at.slice(0, 10);
    if (e.gr !== undefined) {
      garden = openFirstArea(garden);
      garden =
        e.gd === 'water'
          ? water(garden, e.r ?? 0)
          : e.gd === 'weed'
            ? (e.a ?? 0) > 0 && e.r === e.a
              ? pullAt(garden, e.w)
              : garden
            : sunshine(garden, hive);
      if (!e.gd && hive && garden.games % NUMBERS.honeyEvery === 0) things = makeHoney(things);
    }
    // A part of a mixed watering round counts once, with its last game.
    if (e.pt) continue;
    animals = visit(animals, day, garden, open);
    wishes = countGame(wishes, day, friendsOf(animals));
  }
  const yard = withPart(
    withPart(withGarden(wallet, garden), ANIMALS_PART, animals),
    WISHES,
    wishes,
  );
  return things === built ? yard : withPart(yard, THINGS_PART, things);
}
