import type { PageLoad } from './$types';
import { gradeWords } from '#lib/games/practice.js';
import { gardenWallet } from '#lib/garden/store.js';
import { openGarden, requireGarden } from '#lib/state/garden.js';

/**
 * The garden of the grade (accounts plan, F6b): opened from its slice, the
 * games since the last visit counted (rain, weeds, fruit) from the progress
 * shown. No request: the slice and the demo wallet live on this device.
 */
export const load: PageLoad = async ({ parent }) => {
  const { grade, categories } = await parent();
  requireGarden(grade);
  const words = gradeWords(categories);
  const wallet = gardenWallet();
  return {
    words,
    wallet,
    balance: await wallet.balance(),
    view: openGarden(grade, categories, words, Date.now()),
  };
};
