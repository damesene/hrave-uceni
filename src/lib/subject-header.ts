import type { ResolvedPathname } from '$app/types';
import { getGrade } from '#lib/curriculum/index.js';
import type { GradeId } from '#lib/curriculum/grades.js';
import { routes } from '#lib/routes.js';

/**
 * The header line of a subject page, from its load data: the back link (sections
 * and pages override it), the grade then the category or section
 * ("1. třída · Unit 1 – Škola"), and whether back goes to the grade home.
 */
export function subjectHeader(
  grade: GradeId,
  data: { back?: ResolvedPathname; subtitle?: string },
): { back: ResolvedPathname; subtitle: string; home: boolean } {
  const back = data.back ?? routes.gradeHome(grade);
  return {
    back,
    subtitle: [getGrade(grade).name, data.subtitle].filter(Boolean).join(' · '),
    home: back === routes.gradeHome(grade),
  };
}
