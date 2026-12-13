import { error, redirect } from '@sveltejs/kit';
import type { PageLoad } from './$types';
import { routes } from '#lib/routes.js';
import { gradeAlbum } from '#lib/state/album.js';
import { gradeProgress } from '#lib/state/shown-progress.js';

/** One album page (A14); an unknown page is the 404 page. */
export const load: PageLoad = async ({ parent, params }) => {
  const { grade, categories } = await parent();
  if (!gradeProgress(grade)) redirect(307, routes.me(grade));
  if (!gradeAlbum(grade, categories)?.some((p) => p.id === params.page))
    error(404, 'Tahle stránka alba neexistuje.');
  return { pageId: params.page };
};
