import { error, redirect } from '@sveltejs/kit';
import type { PageLoad } from './$types';
import { routes } from '#lib/routes.js';
import { NEST_PAGES, nestAlbumPages } from '#lib/nest/album.js';
import { gradeAlbum } from '#lib/state/album.js';
import { account } from '#lib/state/account.svelte.js';
import { animalsShown, wishesShown } from '#lib/state/garden.js';
import { gradeProgress } from '#lib/state/shown-progress.js';

/** One album page (A14, or the nest's, F6b); an unknown page is the 404 page. */
export const load: PageLoad = async ({ parent, params }) => {
  const { grade, categories } = await parent();
  if (!gradeProgress(grade)) redirect(307, routes.me(grade));
  const shown = NEST_PAGES.includes(params.page)
    ? nestAlbumPages(animalsShown(), wishesShown(), account.wallet?.nest.owned ?? []).find(
        (p) => p.id === params.page,
      )
    : gradeAlbum(grade, categories)?.find((p) => p.id === params.page);
  if (!NEST_PAGES.includes(params.page) && !shown) error(404, 'Tahle stránka alba neexistuje.');
  return {
    pageId: params.page,
    title: 'Moje album',
    titleEmoji: '📒',
    subtitle: shown?.title ?? '',
    back: routes.album(grade),
  };
};
