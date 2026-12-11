import { routes } from '#lib/routes.js';
import { CUSTOM_SUBTITLE } from '#lib/state/selection.js';
import type { PageLoad } from './$types';

export const load: PageLoad = ({ params }) => ({
  back: routes.english.home(params.grade),
  subtitle: CUSTOM_SUBTITLE,
});
