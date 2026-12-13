import type { ClientInit } from '@sveltejs/kit/hooks';
import { migrate } from '#lib/state/migrations.js';
import { appStorage } from '#lib/state/storage.js';

/** Runs once before the app starts. Never throws; synchronous outside `pnpm dev`. */
export const init: ClientInit = () => {
  migrate(appStorage);
  // `pnpm dev` only: the dev account and its panel (CLAUDE.md "Dev account"). The one
  // import of src/lib/dev/; a build drops it with this branch (scripts/build-guard.ts).
  if (import.meta.env.DEV)
    return import('#lib/dev/index.js')
      .then((dev) => dev.installDev())
      .catch((e: unknown) => console.error('[dev] the dev account did not start', e));
};
