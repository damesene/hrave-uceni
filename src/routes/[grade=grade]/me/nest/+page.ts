import type { PageLoad } from './$types';
import { nestStore } from '#lib/nest/store.js';

/**
 * The owl's nest and shop (accounts plan, A18). A standalone mini-game: it
 * talks only to a NestStore (the demo store until F6), so it needs no login
 * and, in the demo, makes no request.
 */
export const load: PageLoad = async () => {
  const store = nestStore();
  return { store, nest: await store.load() };
};
