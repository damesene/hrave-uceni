import type { ClientInit } from '@sveltejs/kit/hooks';
import { migrate } from '#lib/state/migrations.js';
import { appStorage } from '#lib/state/storage.js';

/** Runs once before the app starts. Synchronous and never throws. */
export const init: ClientInit = () => {
  migrate(appStorage);
};
