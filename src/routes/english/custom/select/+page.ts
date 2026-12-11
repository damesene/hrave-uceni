import { GRADE, routes } from '#lib/routes.js';
import { CUSTOM_SUBTITLE } from '#lib/state/selection.js';
import type { PageLoad } from './$types';

export const load: PageLoad = () => ({
  back: routes.english.home(GRADE),
  subtitle: CUSTOM_SUBTITLE,
});
