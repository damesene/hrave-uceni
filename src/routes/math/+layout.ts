import { routes } from '#lib/routes.js';
import type { LayoutLoad } from './$types';

/** Header of the math menu (sections below override `back` and `subtitle`). */
export const load: LayoutLoad = () => ({ back: routes.home(), subtitle: '' });
