import type { ResolvedPathname } from '$app/types';
import { getGrade } from '#lib/curriculum/index.js';
import type { GradeId } from '#lib/curriculum/grades.js';
import type { IconId } from '#lib/icons/icons.js';
import { routes } from '#lib/routes.js';

/**
 * The header line of a subject page, from its load data: the back link (sections
 * and pages override it), the grade and the category or section (shown as
 * "1. třída · Unit 1 – Škola"; phones show only the section), and whether back
 * goes to the grade home.
 */
export function subjectHeader(
  grade: GradeId,
  data: { back?: ResolvedPathname; subtitle?: string; subtitleIcon?: IconId },
): {
  back: ResolvedPathname;
  gradeName: string;
  section: string;
  sectionIcon?: IconId;
  home: boolean;
} {
  const back = data.back ?? routes.gradeHome(grade);
  return {
    back,
    gradeName: getGrade(grade).name,
    section: data.subtitle ?? '',
    sectionIcon: data.subtitle ? data.subtitleIcon : undefined,
    home: back === routes.gradeHome(grade),
  };
}
