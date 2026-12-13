import type { PageLoad } from './$types';
import { gardenWallet } from '#lib/garden/store.js';
import { nestStore } from '#lib/nest/store.js';
import { requireGarden } from '#lib/state/garden.js';

/**
 * The feeder, the friends' wishes and the sets (accounts plan, F6b): the page
 * opens them from their slices and counts the games since the last visit once
 * the progress is loaded; the sets read what the nest owns. No request.
 */
export const load: PageLoad = async ({ parent }) => {
  const { grade } = await parent();
  requireGarden(grade);
  const nest = await nestStore().load();
  const wallet = gardenWallet();
  return {
    wallet,
    balance: await wallet.balance(),
    owned: nest.state.owned,
  };
};
