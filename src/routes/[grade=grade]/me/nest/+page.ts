import type { PageLoad } from './$types';
import { routes } from '#lib/routes.js';

/** The owl's nest (accounts plan, A18, F6): its header, with the acorns; the rest is the wallet. */
export const load: PageLoad = async ({ parent }) => {
  const { grade } = await parent();
  return { title: 'Hnízdo', titleEmoji: '🪺', back: routes.me(grade), balance: true, wide: true };
};
