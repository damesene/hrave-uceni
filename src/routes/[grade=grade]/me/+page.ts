import type { PageLoad } from './$types';

/**
 * "Můj pokrok" (owner, 2026-12-14): the acorns in the header (the nest is
 * reached through the world), and its own width: one column on a phone, two
 * from about 1000px.
 */
export const load: PageLoad = () => ({ balance: true, wide: true });
