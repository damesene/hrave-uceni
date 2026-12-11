import { legacyLoad } from '#lib/legacy.js';
import type { PageLoad } from './$types';

/** Old english URLs without a grade (before plan step 2.2) → grade 1, query kept, one hop. */
export const load: PageLoad = legacyLoad;
