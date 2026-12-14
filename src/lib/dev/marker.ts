/**
 * The dev account's mark (`pnpm dev` only): the prefix of everything it
 * stores (`hrave-uceni-dev:`, never mixed with the app's `hrave-uceni:`) and
 * the string `scripts/build-guard.ts` looks for in `build/`: a build that
 * contains it fails.
 */
export const DEV_MARKER = 'hrave-uceni-dev';

/** Key prefix of the dev account's storage. */
export const DEV_PREFIX = `${DEV_MARKER}:`;
