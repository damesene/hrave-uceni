import { redirect } from '@sveltejs/kit';
import type { PageLoad } from './$types';
import { routes } from '#lib/routes.js';
import { account } from '#lib/state/account.svelte.js';

/**
 * The parent view (accounts plan, A19, F3): logged in, in the account's
 * grade (games are stored there only). The grade's English words (the item
 * names and 🔊) come from the `/me` layout, loaded once from the static
 * content; nothing here calls the API: the page does, once unlocked.
 */
export const load: PageLoad = async ({ parent }) => {
  const { grade, categories } = await parent();
  const profile = account.profile;
  if (!profile) redirect(307, routes.gradeHome(grade));
  if (profile.grade !== grade) redirect(307, routes.me(grade));
  return { categories };
};
