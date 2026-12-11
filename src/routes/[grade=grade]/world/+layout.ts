import { requireSubject } from '#lib/grade-guard.js';
import { routes } from '#lib/routes.js';
import type { LayoutLoad } from './$types';

/** Header of the Prvouka menu (games below override `back` and `subtitle`). */
export const load: LayoutLoad = ({ params }) => {
  requireSubject(params.grade, 'world');
  return { back: routes.gradeHome(params.grade), subtitle: '' };
};
