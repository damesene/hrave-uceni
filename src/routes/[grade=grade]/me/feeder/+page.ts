import type { PageLoad } from './$types';
import { requireGarden } from '#lib/state/garden.js';

/**
 * The feeder, the friends' wishes and the sets (accounts plan, F6b): all in
 * the wallet loaded at the app start (no request). Like the garden, under
 * the account's grade.
 */
export const load: PageLoad = async ({ parent }) => {
  const { grade } = await parent();
  requireGarden(grade);
};
