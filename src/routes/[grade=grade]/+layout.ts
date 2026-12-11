import type { LayoutLoad } from './$types';

/** The grade of every page below (from the URL, checked by the `grade` matcher). */
export const load: LayoutLoad = ({ params }) => ({ grade: params.grade });
