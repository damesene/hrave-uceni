import { loadContent } from '#lib/content/load.js';
import { CONTENT } from '#lib/content/paths.js';
import { validateCauldron } from '#lib/content/validate.js';
import { GRADE, routes } from '#lib/routes.js';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ fetch }) => ({
  back: routes.math.section(GRADE, 'cauldron'),
  content: await loadContent(fetch, CONTENT.cauldron, validateCauldron),
});
