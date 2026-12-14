import type { ResolvedPathname } from '$app/types';
import { GRADE_IDS, getGrade } from '#lib/curriculum/index.js';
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
  data: { back?: ResolvedPathname | null; subtitle?: string; subtitleIcon?: IconId },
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

/** The header of a page outside the subjects (PageShell), from its load data. */
export interface PageHeader {
  title: string;
  emoji?: string;
  hrave: false;
  gradeName: string;
  section: string;
  back: ResolvedPathname | null;
  home: boolean;
}

/**
 * The header of a page outside the subjects ("Můj pokrok" and its pages, the
 * login, the grade picker): the title and emoji, the grade (or the app's name
 * without one) with the subtitle, and the back link one level up, from the
 * load data like a subject's. Without `back` in the data: the grade home, or
 * the start without a grade; `null` shows none.
 */
export function pageHeader(
  grade: GradeId | null,
  data: {
    back?: ResolvedPathname | null;
    title?: string;
    titleEmoji?: string;
    subtitle?: string;
  },
): PageHeader {
  const fallback = grade ? routes.gradeHome(grade) : routes.home();
  const back = data.back === undefined ? fallback : data.back;
  return {
    title: data.title ?? 'Hravé učení',
    emoji: data.titleEmoji,
    hrave: false,
    gradeName: grade ? getGrade(grade).name : 'Hravé učení',
    section: data.subtitle ?? '',
    back,
    // Back to a grade's home (any grade: the picker's) or the start is "Domů".
    home:
      back !== null &&
      (back === routes.home() || GRADE_IDS.some((g) => back === routes.gradeHome(g))),
  };
}

/**
 * The header of the error page (404, broken content): the way back to the
 * start, which goes to the stored grade.
 */
export function errorHeader(status: number): PageHeader {
  return {
    title: status === 404 ? 'Nenalezeno' : 'Chyba',
    emoji: '🦉',
    hrave: false,
    gradeName: 'Hravé učení',
    section: '',
    back: routes.home(),
    home: true,
  };
}
