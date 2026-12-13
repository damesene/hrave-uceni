/**
 * The album pages of the nest (accounts plan, F6b): "Návštěvy", a sticker per
 * forest visitor that has come to the feeder, and "Dárky a sbírky", a sticker
 * per wish fulfilled and per set completed. Built from the feeder and the wishes
 * in the wallet and what the nest owns (not from progress.json), in the same `AlbumPage` shape as the
 * learning pages, so the album's pages and `AlbumStickers` show them as they
 * are. A sticker is `new` (grey) until earned, then `known`; it never goes
 * back. Their kinds (`visits`, `gifts`) give them a two-state legend
 * (`ALBUM_LEGENDS`), never the learning one. Pure; relative imports only.
 */
import type { AlbumKind, AlbumPage, Sticker } from '../progress/album.js';
import { VISITORS, type FeederState, type VisitorId } from './feeder.js';
import { isComplete, SETS } from './sets.js';
import { WISHES, type WishState } from './wishes.js';

export const VISITS_PAGE = 'nest-visits';
export const GIFTS_PAGE = 'nest-gifts';
export const NEST_PAGES: readonly string[] = [VISITS_PAGE, GIFTS_PAGE];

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
    // The nest's pages take Prvouka's green: forest animals and the garden.
    subject: 'world',
    title,
    emoji,
    stickers,
    earned: stickers.filter((s) => s.state === 'known').length,
    total: stickers.length,
  };
}

const sticker = (id: string, face: string, caption: string, earned: boolean): Sticker => ({
  id,
  face,
  caption,
  label: caption,
  state: earned ? 'known' : 'new',
  brave: false,
});

export function nestAlbumPages(
  feeder: Pick<FeederState, 'visited'>,
  wishes: Pick<WishState, 'fulfilled'>,
  owned: readonly string[],
): AlbumPage[] {
  const visits = (Object.keys(VISITORS) as VisitorId[]).map((id) =>
    sticker(`visit:${id}`, VISITORS[id].emoji, VISITORS[id].name, feeder.visited.includes(id)),
  );
  const gifts = [
    ...WISHES.map((w) =>
      sticker(
        `wish:${w.id}`,
        w.gift.emoji,
        `${w.who}: ${w.gift.name}`,
        wishes.fulfilled.includes(w.id),
      ),
    ),
    ...SETS.map((s) => sticker(`set:${s.id}`, s.emoji, s.name, isComplete(s, owned))),
  ];
  return [
    page(VISITS_PAGE, 'visits', 'Návštěvy', '🐿️', visits),
    page(GIFTS_PAGE, 'gifts', 'Dárky a sbírky', '🎁', gifts),
  ];
}
