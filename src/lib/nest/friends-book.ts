/**
 * The friends' book of the owl's world (accounts plan, F6b; its own page
 * "Kamarádi", by the owl's tree, never in the learning album): two sections,
 * "Kamarádi", a sticker per animal (not yet: grey; visited: outlined with
 * "2 ze 3"; a friend: full colour), and "Dárky a sbírky", a sticker per wish
 * fulfilled and per set completed. Built from the animals and the wishes in
 * the wallet and what the nest owns (not from progress.json), in the same
 * `AlbumPage` shape as the album's pages, so `AlbumSheet` and
 * `AlbumStickers` show them as they are. A sticker never goes back. Their
 * kinds (`visits`, `gifts`) give them their own legend (`ALBUM_LEGENDS`),
 * never the learning one. Pure; relative imports only.
 */
import { TAME_VISITS } from '../economy/numbers.js';
import type { AlbumKind, AlbumPage, Sticker, StickerState } from '../progress/album.js';
import { ANIMAL_IDS, ANIMALS, visitsOf, type AnimalsState } from './animals.js';
import { isComplete, SETS } from './sets.js';
import { WISHES, type WishState } from './wishes.js';

export const FRIENDS_SECTION = 'friends';
export const GIFTS_SECTION = 'gifts';

function page(
  id: string,
  kind: AlbumKind,
  title: string,
  emoji: string,
  stickers: Sticker[],
): AlbumPage {
  return {
    id,
    kind,
    // The friends' book takes Prvouka's green: forest animals and the garden.
    subject: 'world',
    title,
    emoji,
    stickers,
    earned: stickers.filter((s) => s.state === 'known').length,
    total: stickers.length,
  };
}

const sticker = (
  id: string,
  face: string,
  caption: string,
  state: StickerState,
  picture?: Sticker['picture'],
  label = caption,
): Sticker => ({ id, face, caption, label, state, brave: false, ...(picture ? { picture } : {}) });

/** An animal's sticker: not yet, visited (`learning`, "2 ze 3"), a friend (`known`). */
function animalSticker(animals: AnimalsState, id: (typeof ANIMAL_IDS)[number]): Sticker {
  const n = Math.min(visitsOf(animals, id), TAME_VISITS);
  const { name, emoji } = ANIMALS[id];
  const state: StickerState = n >= TAME_VISITS ? 'known' : n > 0 ? 'learning' : 'new';
  const caption = state === 'learning' ? `${name} ${n} ze ${TAME_VISITS}` : name;
  return sticker(`animal:${id}`, emoji, caption, state, { animal: id });
}

/** The book's two sections: the animals, then the gifts and sets. */
export function friendsBook(
  animals: AnimalsState,
  wishes: Pick<WishState, 'fulfilled'>,
  owned: readonly string[],
): AlbumPage[] {
  const friends = ANIMAL_IDS.map((id) => animalSticker(animals, id));
  const gifts = [
    ...WISHES.map((w) =>
      sticker(
        `wish:${w.id}`,
        w.gift.emoji,
        `${w.who}: ${w.gift.name}`,
        wishes.fulfilled.includes(w.id) ? 'known' : 'new',
        w.gift.produce ? { produce: w.gift.produce[0] } : undefined,
      ),
    ),
    ...SETS.map((s) =>
      sticker(`set:${s.id}`, s.emoji, s.name, isComplete(s, owned) ? 'known' : 'new'),
    ),
  ];
  return [
    page(FRIENDS_SECTION, 'visits', 'Kamarádi', '🦔', friends),
    page(GIFTS_SECTION, 'gifts', 'Dárky a sbírky', '🎁', gifts),
  ];
}
