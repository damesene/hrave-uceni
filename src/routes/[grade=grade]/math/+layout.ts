import { requireSubject } from '#lib/grade-guard.js';
import { routes } from '#lib/routes.js';
import type { LayoutLoad } from './$types';

/** Header of the math menu (sections below override `back` and `subtitle`). */
export const load: LayoutLoad = ({ params }) => {
  requireSubject(params.grade, 'math');
  return { back: routes.gradeHome(params.grade), subtitle: '' };
};
