import { redirect } from '@sveltejs/kit';
import { resultFromParams } from '#lib/results.js';
import { routes } from '#lib/routes.js';
import type { PageLoad } from './$types';

/** A results URL no game could have written goes back to the word set's menu. */
export const load: PageLoad = async ({ params, url, parent }) => {
  const menu = routes.english.wordSet(params.grade, (await parent()).wordSetId);
  const result = resultFromParams(url.searchParams);
  if (!result) redirect(307, menu);
  return { result, back: menu };
};
