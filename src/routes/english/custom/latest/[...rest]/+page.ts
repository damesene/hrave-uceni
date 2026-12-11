import { redirect } from '@sveltejs/kit';
import { legacyTarget } from '#lib/legacy.js';
import { CUSTOM_WORD_SET, GRADE, routes } from '#lib/routes.js';
import type { PageLoad } from './$types';

/** Old custom selection URLs (D5): `/english/custom/latest/*` → `/english/custom/*`. */
export const load: PageLoad = ({ url }) => {
  redirect(
    308,
    legacyTarget(url.pathname, url.search) ?? routes.english.wordSet(GRADE, CUSTOM_WORD_SET),
  );
};
