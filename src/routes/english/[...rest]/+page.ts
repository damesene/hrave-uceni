import { error, redirect } from '@sveltejs/kit';
import { legacyTarget } from '#lib/legacy.js';
import type { PageLoad } from './$types';

/** Old english URLs without a grade (before plan step 2.2) → grade 1, query kept, one hop. */
export const load: PageLoad = ({ url }) => {
  const target = legacyTarget(url.pathname, url.search);
  // Never taken (every /english URL maps; legacyTarget is null only for current URLs):
  // a 404 rather than a redirect with no target.
  if (!target) error(404, 'Tahle stránka neexistuje.');
  redirect(308, target);
};
